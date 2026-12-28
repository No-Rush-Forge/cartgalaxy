import { randomBytes } from "crypto";
import pool from "../config/db.js";
import { sendPushToUser } from "../services/pushNotificationService.js";
import { ensureUserSubscription } from "../services/subscriptionService.js";
import { getPlatformSettings } from "../services/platformSettingsService.js";

// =====================================================
// COMMON HELPERS
// =====================================================

const isValidUUID = (value) => {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    String(value || ""),
  );
};

const toCents = (value) => {
  const amount = Number(value);

  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("Invalid monetary amount.");
  }

  return Math.round(amount * 100);
};

const fromCents = (value) => {
  return (value / 100).toFixed(2);
};

const generateOrderNumber = () => {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const random = randomBytes(3).toString("hex").toUpperCase();

  return `CG-${date}-${random}`;
};

const getOwnerUserId = (req) => {
  return req.user?.user_id;
};

// =====================================================
// 1. CUSTOMER: PLACE ORDER
// POST /api/customer-orders/:storeId
// =====================================================

export const placeOrder = async (req, res) => {
  const platformSettings = await getPlatformSettings();
  if (platformSettings.maintenanceMode) {
    return res.status(503).json({
      success: false,
      maintenanceMode: true,
      message:
        "Storefronts are temporarily offline for scheduled maintenance. Please check back soon.",
    });
  }

  const storeId = req.params.storeId;
  const customerId = req.customer?.customer_id;

  if (!isValidUUID(storeId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid store ID.",
    });
  }

  if (!customerId) {
    return res.status(401).json({
      success: false,
      message: "Customer authentication is required.",
    });
  }

  const {
    fulfillmentType,
    customerPhone,
    deliveryAddress,
    deliveryCity,
    deliveryState,
    deliveryPostalCode,
    deliveryCountry,
    paymentMethod,
    customerNotes,
  } = req.body;

  const fulfillment = String(fulfillmentType || "").toLowerCase();
  const selectedPaymentMethod = String(paymentMethod || "").trim();

  if (!["delivery", "pickup"].includes(fulfillment)) {
    return res.status(400).json({
      success: false,
      message: "Select a valid delivery or pickup option.",
    });
  }

  const phone = String(customerPhone || req.customer.phone || "").trim();

  if (!phone) {
    return res.status(400).json({
      success: false,
      message: "A customer phone number is required.",
    });
  }

  if (!selectedPaymentMethod) {
    return res.status(400).json({
      success: false,
      message: "Select a payment method.",
    });
  }

  if (fulfillment === "delivery" && !String(deliveryAddress || "").trim()) {
    return res.status(400).json({
      success: false,
      message: "Delivery address is required.",
    });
  }

  let client;
  let transactionStarted = false;

  try {
    client = await pool.connect();

    await client.query("BEGIN");
    transactionStarted = true;

    // -------------------------------------------------
    // A. Verify store and retrieve its settings
    // -------------------------------------------------

    const storeResult = await client.query(
      `SELECT
          s.store_id,
          s.owner_user_id,
          s.business_name,
          s.status,
          COALESCE(ss.is_open, TRUE) AS is_open,
          COALESCE(ss.delivery_enabled, FALSE) AS delivery_enabled,
          COALESCE(ss.pickup_enabled, TRUE) AS pickup_enabled,
          COALESCE(ss.delivery_charge, 0) AS delivery_charge,
          ss.free_delivery_threshold,
          COALESCE(ss.currency, 'INR') AS currency,
          COALESCE(ss.payment_methods, ARRAY[]::text[]) AS payment_methods
       FROM stores s
       INNER JOIN users u
          ON u.user_id = s.owner_user_id
       LEFT JOIN store_settings ss
          ON ss.store_id = s.store_id
       WHERE s.store_id = $1
         AND s.status = 'Published'
         AND u.is_active = TRUE
       FOR SHARE OF s`,
      [storeId],
    );

    if (storeResult.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(404).json({
        success: false,
        message: "Store not found or unavailable.",
      });
    }

    const store = storeResult.rows[0];

    if (!store.is_open) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(400).json({
        success: false,
        message: "This store is currently closed and not accepting orders.",
      });
    }

    if (fulfillment === "delivery" && !store.delivery_enabled) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(400).json({
        success: false,
        message: "Delivery is not available for this store.",
      });
    }

    if (fulfillment === "pickup" && !store.pickup_enabled) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(400).json({
        success: false,
        message: "Pickup is not available for this store.",
      });
    }

    const allowedMethods = Array.isArray(store.payment_methods)
      ? store.payment_methods
      : [];

    const matchedPaymentMethod = allowedMethods.find(
      (method) =>
        String(method).toLowerCase() === selectedPaymentMethod.toLowerCase(),
    );

    if (!matchedPaymentMethod) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(400).json({
        success: false,
        message: "Selected payment method is not available.",
      });
    }

    // -------------------------------------------------
    // B. Find and lock the customer's cart
    // -------------------------------------------------

    const cartResult = await client.query(
      `SELECT cart_id
       FROM customer_carts
       WHERE customer_id = $1
         AND store_id = $2
       FOR UPDATE`,
      [customerId, storeId],
    );

    if (cartResult.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(400).json({
        success: false,
        message: "Your cart is empty.",
      });
    }

    const cartId = cartResult.rows[0].cart_id;

    // -------------------------------------------------
    // C. Retrieve cart items and verify products
    // -------------------------------------------------

    const itemsResult = await client.query(
      `SELECT
          ci.product_id,
          ci.quantity,
          COALESCE(p.name, ci.product_name, 'Deleted product') AS name,
          p.sku,
          p.price,
          p.is_available,
          p.status,
          p.store_id AS product_store_id
       FROM customer_cart_items ci
       LEFT JOIN products p
          ON p.product_id = ci.product_id
       WHERE ci.cart_id = $1
       FOR UPDATE OF ci`,
      [cartId],
    );

    const cartItems = itemsResult.rows;

    if (cartItems.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(400).json({
        success: false,
        message: "Your cart is empty.",
      });
    }

    const invalidItems = cartItems.filter(
      (item) =>
        !item.product_id ||
        item.status !== "Published" ||
        item.is_available !== true,
    );

    if (invalidItems.length > 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      const names = invalidItems.map((i) => i.name).join(", ");
      return res.status(409).json({
        success: false,
        message: `Some items in your cart are unavailable or no longer sold (${names}). Please remove them from your cart before placing the order.`,
      });
    }

    // -------------------------------------------------
    // D. Validate products and calculate totals
    // -------------------------------------------------

    let subtotalCents = 0;

    const orderItems = [];

    for (const item of cartItems) {
      if (item.product_store_id !== storeId) {
        throw new Error("A cart product does not belong to this store.");
      }

      if (item.status !== "Published" || !item.is_available) {
        throw new Error(`The product "${item.name}" is no longer available.`);
      }

      if (
        !Number.isInteger(Number(item.quantity)) ||
        Number(item.quantity) <= 0
      ) {
        throw new Error("Invalid product quantity in cart.");
      }

      const unitPriceCents = toCents(item.price);
      const quantity = Number(item.quantity);
      const lineTotalCents = unitPriceCents * quantity;

      subtotalCents += lineTotalCents;

      orderItems.push({
        product_id: item.product_id,
        product_name: item.name,
        product_sku: item.sku,
        unit_price: fromCents(unitPriceCents),
        quantity,
        line_total: fromCents(lineTotalCents),
      });
    }

    // Calculate free delivery eligibility using backend values.
const freeDeliveryThresholdCents =
  store.free_delivery_threshold == null
    ? 0
    : toCents(store.free_delivery_threshold);

const isFreeDelivery =
  fulfillment === "delivery" &&
  freeDeliveryThresholdCents > 0 &&
  subtotalCents >= freeDeliveryThresholdCents;

// Calculate final delivery charge.
const deliveryChargeCents =
  fulfillment === "delivery" && !isFreeDelivery
    ? toCents(store.delivery_charge)
    : 0;

// Calculate final payable amount.
const totalCents = subtotalCents + deliveryChargeCents;

    // -------------------------------------------------
    // E. Create the order
    // -------------------------------------------------

    const orderNumber = generateOrderNumber();

    const orderResult = await client.query(
      `INSERT INTO customer_orders (
          order_number,
          customer_id,
          store_id,
          customer_name,
          customer_email,
          customer_phone,
          fulfillment_type,
          delivery_address,
          delivery_city,
          delivery_state,
          delivery_postal_code,
          delivery_country,
          payment_method,
          subtotal,
          delivery_charge,
          total_amount,
          currency,
          customer_notes
       )
       VALUES (
          $1, $2, $3, $4, $5, $6, $7,
          $8, $9, $10, $11, $12, $13,
          $14, $15, $16, $17, $18
       )
       RETURNING *`,
      [
        orderNumber,
        customerId,
        storeId,
        req.customer.full_name,
        req.customer.email,
        phone,
        fulfillment,
        fulfillment === "delivery" ? String(deliveryAddress).trim() : null,
        fulfillment === "delivery" ? deliveryCity || null : null,
        fulfillment === "delivery" ? deliveryState || null : null,
        fulfillment === "delivery" ? deliveryPostalCode || null : null,
        fulfillment === "delivery" ? deliveryCountry || null : null,
        matchedPaymentMethod,
        fromCents(subtotalCents),
        fromCents(deliveryChargeCents),
        fromCents(totalCents),
        store.currency,
        customerNotes || null,
      ],
    );

    const order = orderResult.rows[0];

    // -------------------------------------------------
    // F. Insert individual order items
    // -------------------------------------------------

    for (const item of orderItems) {
      await client.query(
        `INSERT INTO customer_order_items (
            order_id,
            product_id,
            product_name,
            product_sku,
            unit_price,
            quantity,
            line_total
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          order.order_id,
          item.product_id,
          item.product_name,
          item.product_sku,
          item.unit_price,
          item.quantity,
          item.line_total,
        ],
      );
    }


    // -------------------------------------------------
    // G. Save customer's latest delivery address
    // -------------------------------------------------

    if (fulfillment === "delivery") {
      await client.query(
        `UPDATE customers
         SET
           delivery_address = $1,
           delivery_city = COALESCE(NULLIF($2, ''), delivery_city),
           delivery_state = COALESCE(NULLIF($3, ''), delivery_state),
           delivery_postal_code = COALESCE(NULLIF($4, ''), delivery_postal_code),
           delivery_country = COALESCE(NULLIF($5, ''), delivery_country),
           updated_at = NOW()
         WHERE customer_id = $6`,
        [
          String(deliveryAddress).trim(),
          String(deliveryCity || "").trim(),
          String(deliveryState || "").trim(),
          String(deliveryPostalCode || "").trim(),
          String(deliveryCountry || "").trim(),
          customerId
        ]
      );
    }


    // -------------------------------------------------
    // G. Clear cart only after order creation succeeds
    // -------------------------------------------------

    await client.query(
      `DELETE FROM customer_cart_items
       WHERE cart_id = $1`,
      [cartId],
    );

    await client.query(
      `UPDATE customer_carts
       SET updated_at = NOW()
       WHERE cart_id = $1`,
      [cartId],
    );

    // -------------------------------------------------
    // H. Commit transaction
    // -------------------------------------------------

    await client.query("COMMIT");
    transactionStarted = false;

    let invoiceEnabled = false;
    if (store.owner_user_id) {
      try {
        const ownerSub = await ensureUserSubscription(store.owner_user_id);
        invoiceEnabled = Boolean(ownerSub?.hasInvoiceDownload);

        sendPushToUser(store.owner_user_id, {
          title: `New Order ${order.order_number}`,
          body: `${order.customer_name || "Customer"} placed an order (${order.currency || "INR"} ${order.total_amount}) on ${store.business_name}.`,
          url: "/orders",
          tag: `order-${order.order_number}`,
        });
      } catch (postCommitErr) {
        console.error("Post-commit order notification/sub error:", postCommitErr);
      }
    }

    return res.status(201).json({
      success: true,
      message: "Your order has been placed successfully.",
      order: {
        ...order,
        invoice_enabled: invoiceEnabled,
      },
      items: orderItems,
    });
  } catch (error) {
    if (client && transactionStarted) {
      await client.query("ROLLBACK");
    }

    console.error("Place Order Error:", error);

    const validationMessages = [
      "A cart product does not belong to this store.",
      "Invalid product quantity in cart.",
    ];

    if (
      validationMessages.includes(error.message) ||
      error.message.startsWith("The product ")
    ) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to place your order. Please try again.",
    });
  } finally {
    if (client) client.release();
  }
};

// =====================================================
// 2. CUSTOMER: GET ALL MY ORDERS
// GET /api/customer-orders
// =====================================================

export const getCustomerOrders = async (req, res) => {
  try {
    const customerId = req.customer.customer_id;

    const result = await pool.query(
      `SELECT
          o.*,
          s.business_name AS store_name,
          (
            SELECT COUNT(*)
            FROM customer_order_items oi
            WHERE oi.order_id = o.order_id
          ) AS item_count
       FROM customer_orders o
       INNER JOIN stores s
          ON s.store_id = o.store_id
       WHERE o.customer_id = $1
       ORDER BY o.created_at DESC`,
      [customerId],
    );

    return res.status(200).json({
      success: true,
      orders: result.rows,
    });
  } catch (error) {
    console.error("Customer Orders Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve your orders.",
    });
  }
};

// =====================================================
// 3. CUSTOMER: GET SINGLE ORDER
// GET /api/customer-orders/:orderId
// =====================================================

export const getCustomerOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    const customerId = req.customer.customer_id;

    if (!isValidUUID(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    const orderResult = await pool.query(
      `SELECT
          o.*,
          s.business_name AS store_name,
          s.phone AS store_phone,
          s.owner_user_id
       FROM customer_orders o
       INNER JOIN stores s
          ON s.store_id = o.store_id
       WHERE o.order_id = $1
         AND o.customer_id = $2
       LIMIT 1`,
      [orderId, customerId],
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    const { owner_user_id: ownerUserId, ...orderRow } = orderResult.rows[0];
    let invoiceEnabled = false;
    if (ownerUserId) {
      const ownerSub = await ensureUserSubscription(ownerUserId);
      invoiceEnabled = Boolean(ownerSub?.hasInvoiceDownload);
    }

    const itemsResult = await pool.query(
      `SELECT *
       FROM customer_order_items
       WHERE order_id = $1
       ORDER BY created_at ASC`,
      [orderId],
    );

    return res.status(200).json({
      success: true,
      order: {
        ...orderRow,
        invoice_enabled: invoiceEnabled,
      },
      items: itemsResult.rows,
    });
  } catch (error) {
    console.error("Customer Order Details Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve order details.",
    });
  }
};

// =====================================================
// 4. STORE OWNER: DASHBOARD ORDER STATISTICS
// GET /api/orders/stats
// =====================================================

export const getDashboardStats = async (req, res) => {
  try {
    const ownerUserId = getOwnerUserId(req);

    if (!ownerUserId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const result = await pool.query(
      `SELECT
          COUNT(o.order_id)::INTEGER AS total_orders,

          COUNT(o.order_id) FILTER (
            WHERE o.status = 'pending'
          )::INTEGER AS pending_orders,

          COUNT(o.order_id) FILTER (
            WHERE o.status = 'confirmed'
          )::INTEGER AS confirmed_orders,

          COUNT(o.order_id) FILTER (
            WHERE o.status = 'delivered'
          )::INTEGER AS delivered_orders,

          COUNT(o.order_id) FILTER (
            WHERE o.status = 'cancelled'
          )::INTEGER AS cancelled_orders,

          COALESCE(
            SUM(o.total_amount) FILTER (
              WHERE o.status = 'delivered'
            ), 0
          ) AS total_revenue

       FROM customer_orders o
       INNER JOIN stores s
          ON s.store_id = o.store_id
       WHERE s.owner_user_id = $1`,
      [ownerUserId],
    );

    return res.status(200).json({
      success: true,
      stats: result.rows[0],
    });
  } catch (error) {
    console.error("Order Dashboard Stats Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve order statistics.",
    });
  }
};

// =====================================================
// 5. STORE OWNER: LIST ORDERS
// GET /api/orders
// =====================================================

export const listOrders = async (req, res) => {
  try {
    const ownerUserId = getOwnerUserId(req);

    if (!ownerUserId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const { status } = req.query;
    const search = String(req.query.search || "").trim();
    const date = String(req.query.date || "").trim();
    const isExport = req.query.export === "true";
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = isExport
      ? 5000
      : Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const offset = isExport ? 0 : (page - 1) * limit;

    const allowedStatuses = ["pending", "confirmed", "delivered", "cancelled"];

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status filter.",
      });
    }

    const values = [ownerUserId];
    const conditions = ["s.owner_user_id = $1"];

    if (status) {
      values.push(status);
      conditions.push(`o.status = $${values.length}`);
    }

    if (search) {
      values.push(`%${search}%`);
      const idx = values.length;
      conditions.push(
        `(COALESCE(o.order_number, '') ILIKE $${idx} OR COALESCE(o.customer_name, '') ILIKE $${idx} OR COALESCE(o.customer_email, '') ILIKE $${idx} OR COALESCE(o.customer_phone, '') ILIKE $${idx})`
      );
    }

    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      values.push(date);
      conditions.push(`DATE(o.created_at) = $${values.length}::date`);
    }

    const whereClause = `WHERE ${conditions.join(" AND ")}`;

    const [result, countResult, summaryResult] = await Promise.all([
      pool.query(
        `SELECT
            o.*,
            s.business_name AS store_name,
            (
              SELECT COUNT(*)
              FROM customer_order_items oi
              WHERE oi.order_id = o.order_id
            ) AS item_count
         FROM customer_orders o
         INNER JOIN stores s
            ON s.store_id = o.store_id
         ${whereClause}
         ORDER BY o.created_at DESC
         LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
        [...values, limit, offset],
      ),
      pool.query(
        `SELECT COUNT(*)::INTEGER AS total
         FROM customer_orders o
         INNER JOIN stores s ON s.store_id = o.store_id
         ${whereClause}`,
        values,
      ),
      pool.query(
        `SELECT
           COUNT(*)::INTEGER AS total,
           COUNT(*) FILTER (WHERE o.status = 'pending')::INTEGER AS pending,
           COUNT(*) FILTER (WHERE o.status = 'delivered')::INTEGER AS delivered,
           COUNT(*) FILTER (WHERE o.status = 'cancelled')::INTEGER AS cancelled
         FROM customer_orders o
         INNER JOIN stores s ON s.store_id = o.store_id
         WHERE s.owner_user_id = $1`,
        [ownerUserId],
      ),
    ]);

    const total = countResult.rows[0]?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return res.status(200).json({
      success: true,
      orders: result.rows,
      summary: summaryResult.rows[0] || {
        total: 0,
        pending: 0,
        delivered: 0,
        cancelled: 0,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    });
  } catch (error) {
    console.error("List Orders Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve orders.",
    });
  }
};

// =====================================================
// STORE OWNER: LIST CUSTOMERS
// GET /api/orders/customers
// =====================================================

export const listCustomers = async (req, res) => {
  try {
    const ownerUserId = getOwnerUserId(req);

    if (!ownerUserId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const search = String(req.query.search || "").trim();
    const isExport = req.query.export === "true";
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = isExport
      ? 5000
      : Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const offset = isExport ? 0 : (page - 1) * limit;

    const [result, countResult, summaryResult] = await Promise.all([
      pool.query(
        `
        SELECT
          c.customer_id,
          c.full_name,
          c.email,
          c.phone,
          c.is_active,
          c.created_at,
          COUNT(DISTINCT o.order_id)::INTEGER AS total_orders,
          COALESCE(SUM(o.total_amount), 0) AS total_spent,
          MAX(o.created_at) AS last_order_at,
          MAX(s.business_name) AS store_name,
          COUNT(DISTINCT o.store_id)::INTEGER AS total_stores
        FROM customers c
        INNER JOIN customer_orders o
          ON o.customer_id = c.customer_id
        INNER JOIN stores s
          ON s.store_id = o.store_id
        WHERE s.owner_user_id = $1
          AND (
            $2 = ''
            OR c.full_name ILIKE '%' || $2 || '%'
            OR COALESCE(c.email, '') ILIKE '%' || $2 || '%'
            OR COALESCE(c.phone, '') ILIKE '%' || $2 || '%'
          )
        GROUP BY
          c.customer_id,
          c.full_name,
          c.email,
          c.phone,
          c.is_active,
          c.created_at
        ORDER BY MAX(o.created_at) DESC
        LIMIT $3 OFFSET $4
        `,
        [ownerUserId, search, limit, offset],
      ),
      pool.query(
        `
        SELECT COUNT(DISTINCT c.customer_id)::INTEGER AS total
        FROM customers c
        INNER JOIN customer_orders o ON o.customer_id = c.customer_id
        INNER JOIN stores s ON s.store_id = o.store_id
        WHERE s.owner_user_id = $1
          AND (
            $2 = ''
            OR c.full_name ILIKE '%' || $2 || '%'
            OR COALESCE(c.email, '') ILIKE '%' || $2 || '%'
            OR COALESCE(c.phone, '') ILIKE '%' || $2 || '%'
          )
        `,
        [ownerUserId, search],
      ),
      pool.query(
        `
        SELECT
          COUNT(DISTINCT o.customer_id)::INTEGER AS total,
          COUNT(DISTINCT o.order_id)::INTEGER AS orders,
          COALESCE(SUM(o.total_amount), 0) AS spending
        FROM customer_orders o
        INNER JOIN stores s ON s.store_id = o.store_id
        WHERE s.owner_user_id = $1
        `,
        [ownerUserId],
      ),
    ]);

    const total = countResult.rows[0]?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return res.status(200).json({
      success: true,
      customers: result.rows,
      summary: summaryResult.rows[0] || { total: 0, orders: 0, spending: 0 },
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    });
  } catch (error) {
    console.error("List Customers Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve customers.",
    });
  }
};

// =====================================================
// STORE OWNER: GET CUSTOMER DETAILS AND ORDER HISTORY
// GET /api/orders/customers/:customerId
// =====================================================

export const getCustomerDetails = async (req, res) => {
  try {
    const ownerUserId = getOwnerUserId(req);
    const { customerId } = req.params;

    if (!ownerUserId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!isValidUUID(customerId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid customer ID.",
      });
    }

    // 1. Retrieve customer information and purchase summary.
    // Only include orders belonging to this store owner.
    const customerResult = await pool.query(
      `
      SELECT
        c.customer_id,
        c.full_name,
        c.email,
        c.phone,
        c.is_active,
        c.created_at,

        COUNT(DISTINCT o.order_id)::INTEGER AS total_orders,

        COALESCE(SUM(o.total_amount), 0) AS total_spent,

        MAX(o.created_at) AS last_order_at,

        MAX(s.business_name) AS store_name,

        COUNT(DISTINCT o.store_id)::INTEGER AS total_stores

      FROM customers c

      INNER JOIN customer_orders o
        ON o.customer_id = c.customer_id

      INNER JOIN stores s
        ON s.store_id = o.store_id

      WHERE c.customer_id = $1
        AND s.owner_user_id = $2

      GROUP BY
        c.customer_id,
        c.full_name,
        c.email,
        c.phone,
        c.is_active,
        c.created_at

      LIMIT 1
      `,
      [customerId, ownerUserId],
    );

    if (customerResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Customer not found.",
      });
    }

    // 2. Retrieve this customer's orders from the owner's stores.
    const ordersResult = await pool.query(
      `
      SELECT
        o.*,
        s.business_name AS store_name,

        (
          SELECT COUNT(*)
          FROM customer_order_items oi
          WHERE oi.order_id = o.order_id
        ) AS item_count

      FROM customer_orders o

      INNER JOIN stores s
        ON s.store_id = o.store_id

      WHERE o.customer_id = $1
        AND s.owner_user_id = $2

      ORDER BY o.created_at DESC
      `,
      [customerId, ownerUserId],
    );

    return res.status(200).json({
      success: true,
      customer: customerResult.rows[0],
      orders: ordersResult.rows,
    });
  } catch (error) {
    console.error("Get Customer Details Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve customer details.",
    });
  }
};

// =====================================================
// 6. STORE OWNER: GET SINGLE ORDER
// GET /api/orders/:id
// =====================================================

export const getOrder = async (req, res) => {
  try {
    const ownerUserId = getOwnerUserId(req);
    const orderId = req.params.id;

    if (!ownerUserId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!isValidUUID(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    const orderResult = await pool.query(
      `SELECT
          o.*,
          s.business_name AS store_name

       FROM customer_orders o
       INNER JOIN stores s
          ON s.store_id = o.store_id

       WHERE o.order_id = $1
         AND s.owner_user_id = $2

       LIMIT 1`,
      [orderId, ownerUserId],
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    const itemsResult = await pool.query(
      `SELECT *
       FROM customer_order_items
       WHERE order_id = $1
       ORDER BY created_at ASC`,
      [orderId],
    );

    return res.status(200).json({
      success: true,
      order: orderResult.rows[0],
      items: itemsResult.rows,
    });
  } catch (error) {
    console.error("Get Order Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve order details.",
    });
  }
};

// =====================================================
// 7. STORE OWNER: UPDATE ORDER STATUS
// PUT /api/orders/:id/status
// =====================================================

export const updateOrderStatus = async (req, res) => {
  try {
    const ownerUserId = getOwnerUserId(req);
    const orderId = req.params.id;
    const { status } = req.body;

    if (!ownerUserId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!isValidUUID(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    const allowedStatuses = ["pending", "confirmed", "delivered", "cancelled"];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status.",
      });
    }

    const result = await pool.query(
      `UPDATE customer_orders o

       SET
          status = $1,
          updated_at = NOW()

       FROM stores s

       WHERE o.order_id = $2
         AND s.store_id = o.store_id
         AND s.owner_user_id = $3

       RETURNING o.*`,
      [status, orderId, ownerUserId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Order not found or access denied.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Order status updated successfully.",
      order: result.rows[0],
    });
  } catch (error) {
    console.error("Update Order Status Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update order status.",
    });
  }
};

// =====================================================
// 8. STORE OWNER: UPDATE PAYMENT STATUS
// PUT /api/orders/:id/payment-status
// =====================================================

export const updateOrderPaymentStatus = async (req, res) => {
  try {
    const ownerUserId = getOwnerUserId(req);
    const orderId = req.params.id;
    const { paymentStatus } = req.body;

    if (!ownerUserId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!isValidUUID(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    const allowedPaymentStatuses = ["pending", "paid", "failed", "refunded"];

    if (!allowedPaymentStatuses.includes(paymentStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment status.",
      });
    }

    const result = await pool.query(
      `UPDATE customer_orders o
       SET
          payment_status = $1,
          updated_at = NOW()
       FROM stores s
       WHERE o.order_id = $2
         AND s.store_id = o.store_id
         AND s.owner_user_id = $3
       RETURNING o.*`,
      [paymentStatus, orderId, ownerUserId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Order not found or access denied.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Payment status updated successfully.",
      order: result.rows[0],
    });
  } catch (error) {
    console.error("Update Payment Status Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update payment status.",
    });
  }
};

// Confirm that the customer has sent the WhatsApp order notification.
export const confirmWhatsAppNotification = async (req, res) => {
  try {
    const { orderId } = req.params;
    const customerId = req.customer.customer_id;

    if (!isValidUUID(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    const result = await pool.query(
      `
      UPDATE customer_orders
      SET
        whatsapp_notification_confirmed_at =
          COALESCE(whatsapp_notification_confirmed_at, NOW()),
        updated_at = NOW()
      WHERE order_id = $1
        AND customer_id = $2
      RETURNING
        order_id,
        whatsapp_notification_confirmed_at
      `,
      [orderId, customerId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "WhatsApp notification confirmation saved.",
      order: result.rows[0],
    });
  } catch (error) {
    console.error("Confirm WhatsApp Notification Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to confirm WhatsApp notification.",
    });
  }
};
