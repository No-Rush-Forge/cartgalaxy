import pool from "../config/db.js";

const isValidUUID = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value || "",
  );

  // Convert monetary values to cents to avoid floating-point calculation errors.
const toCents = (value) => Math.round(Number(value || 0) * 100);

const fromCents = (value) => Number((value / 100).toFixed(2));

let cartSchemaReady = false;

async function ensureCartItemSchema() {
  if (cartSchemaReady) return;
  await pool.query(`
    ALTER TABLE public.customer_cart_items
      ADD COLUMN IF NOT EXISTS product_name VARCHAR(255);
    ALTER TABLE public.customer_cart_items
      ALTER COLUMN product_id DROP NOT NULL;
    ALTER TABLE public.customer_cart_items
      DROP CONSTRAINT IF EXISTS customer_cart_items_product_id_fkey;
    ALTER TABLE public.customer_cart_items
      ADD CONSTRAINT customer_cart_items_product_id_fkey
      FOREIGN KEY (product_id) REFERENCES public.products(product_id) ON DELETE SET NULL;
  `);
  cartSchemaReady = true;
}

// Get an existing cart or create one when required
const getOrCreateCart = async (customerId, storeId) => {
  const result = await pool.query(
    `INSERT INTO customer_carts (customer_id, store_id)
     VALUES ($1, $2)
     ON CONFLICT (customer_id, store_id) DO NOTHING
     RETURNING cart_id`,
    [customerId, storeId],
  );

  if (result.rows.length > 0) {
    return result.rows[0].cart_id;
  }

  const existingCart = await pool.query(
    `SELECT cart_id
     FROM customer_carts
     WHERE customer_id = $1 AND store_id = $2
     LIMIT 1`,
    [customerId, storeId],
  );

  return existingCart.rows[0]?.cart_id;
};

// Build full cart + pricing payload (shared by GET and cart mutations)
const buildCartPayload = async (customerId, storeId, requestedFulfillment) => {
  if (
    requestedFulfillment !== undefined &&
    !["delivery", "pickup"].includes(requestedFulfillment)
  ) {
    return { ok: false, status: 400, message: "Invalid fulfillment type." };
  }

  // Fetch store delivery and pickup settings.
  const storeResult = await pool.query(
    `SELECT
       s.store_id,
       COALESCE(ss.delivery_enabled, FALSE) AS delivery_enabled,
       COALESCE(ss.pickup_enabled, TRUE) AS pickup_enabled,
       COALESCE(ss.delivery_charge, 0) AS delivery_charge,
       ss.free_delivery_threshold,
       COALESCE(ss.currency, 'INR') AS currency
     FROM stores s
     INNER JOIN users u
       ON u.user_id = s.owner_user_id
     LEFT JOIN store_settings ss
       ON ss.store_id = s.store_id
     WHERE s.store_id = $1
       AND s.status = 'Published'
       AND u.is_active = TRUE
     LIMIT 1`,
    [storeId]
  );

  if (storeResult.rows.length === 0) {
    return { ok: false, status: 404, message: "Store not found." };
  }

  const store = storeResult.rows[0];

  if (!store.delivery_enabled && !store.pickup_enabled) {
    return {
      ok: false,
      status: 400,
      message: "This store is currently not accepting delivery or pickup orders.",
    };
  }

  // Auto-select pickup when fulfillment is omitted and delivery is disabled.
  const fulfillment =
    requestedFulfillment ||
    (store.delivery_enabled ? "delivery" : "pickup");

  if (fulfillment === "delivery" && !store.delivery_enabled) {
    return {
      ok: false,
      status: 400,
      message: "Delivery is not available for this store.",
    };
  }

  if (fulfillment === "pickup" && !store.pickup_enabled) {
    return {
      ok: false,
      status: 400,
      message: "Store pickup is not available for this store.",
    };
  }

  // Find the customer's cart.
  const cartResult = await pool.query(
    `SELECT cart_id
     FROM customer_carts
     WHERE customer_id = $1 AND store_id = $2
     LIMIT 1`,
    [customerId, storeId]
  );

  let items = [];
  let removedDeletedItems = [];

  if (cartResult.rows.length > 0) {
    const cartId = cartResult.rows[0].cart_id;

    const itemsResult = await pool.query(
      `SELECT
         ci.cart_item_id,
         ci.product_id,
         COALESCE(p.name, ci.product_name, 'Deleted product') AS name,
         p.price,
         p.is_available,
         p.status,
         COALESCE(c.name, 'Uncategorized') AS category_name,
         ci.quantity
       FROM customer_cart_items ci
       LEFT JOIN products p
         ON p.product_id = ci.product_id
       LEFT JOIN categories c
         ON c.category_id = p.category_id
       WHERE ci.cart_id = $1
       ORDER BY ci.created_at ASC`,
      [cartId]
    );

    const deletedIds = [];
    const activeRows = [];

    for (const row of itemsResult.rows) {
      if (!row.product_id) {
        deletedIds.push(row.cart_item_id);
        removedDeletedItems.push({ name: row.name });
      } else {
        activeRows.push(row);
      }
    }

    if (deletedIds.length > 0) {
      await pool.query(
        `DELETE FROM customer_cart_items WHERE cart_item_id = ANY($1::uuid[])`,
        [deletedIds]
      );
    }

    items = activeRows.map((item) => {
      const isAvailable =
        item.is_available === true && item.status === "Published";
      const priceCents = toCents(item.price);
      const lineTotalCents = isAvailable ? priceCents * item.quantity : 0;

      return {
        id: item.product_id,
        product_id: item.product_id,
        name: item.name,
        category: item.category_name || "Uncategorized",
        price: fromCents(priceCents),
        quantity: item.quantity,
        is_available: isAvailable,
        line_total: fromCents(lineTotalCents),
      };
    });
  }

  const hasUnavailableItems = items.some((item) => !item.is_available);
  const subtotalCents = items.reduce(
    (total, item) =>
      item.is_available ? total + toCents(item.line_total) : total,
    0
  );

  const deliveryChargeSettingCents = toCents(store.delivery_charge);
  const thresholdCents =
    store.free_delivery_threshold == null
      ? null
      : toCents(store.free_delivery_threshold);

  const deliveryQualifiesFree =
    store.delivery_enabled &&
    thresholdCents !== null &&
    thresholdCents > 0 &&
    subtotalCents >= thresholdCents;

  const deliveryOnlyChargeCents =
    store.delivery_enabled && !deliveryQualifiesFree
      ? deliveryChargeSettingCents
      : 0;

  const isFreeDelivery = fulfillment === "delivery" && deliveryQualifiesFree;
  const deliveryChargeCents =
    fulfillment === "delivery" ? deliveryOnlyChargeCents : 0;
  const totalCents = subtotalCents + deliveryChargeCents;

  return {
    ok: true,
    data: {
      items,
      removed_deleted_items: removedDeletedItems,
      has_unavailable_items: hasUnavailableItems,
      pricing: {
        fulfillment,
        currency: store.currency,
        subtotal: fromCents(subtotalCents),
        delivery_charge: fromCents(deliveryChargeCents),
        free_delivery_threshold:
          thresholdCents === null ? null : fromCents(thresholdCents),
        is_free_delivery: isFreeDelivery,
        total: fromCents(totalCents),
        delivery_quote: {
          delivery_charge: fromCents(deliveryOnlyChargeCents),
          is_free_delivery: deliveryQualifiesFree,
          total: fromCents(subtotalCents + deliveryOnlyChargeCents),
        },
        pickup_quote: {
          delivery_charge: 0,
          is_free_delivery: false,
          total: fromCents(subtotalCents),
        },
      },
      fulfillment_options: {
        delivery_enabled: store.delivery_enabled,
        pickup_enabled: store.pickup_enabled,
      },
    },
  };
};

// GET /api/cart/:storeId

export const getCart = async (req, res) => {
  try {
    await ensureCartItemSchema();
    const { storeId } = req.params;
    const customerId = req.customer.customer_id;

    if (!isValidUUID(storeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid store ID.",
      });
    }

    const result = await buildCartPayload(
      customerId,
      storeId,
      req.query.fulfillment
    );

    if (!result.ok) {
      return res.status(result.status).json({
        success: false,
        message: result.message,
      });
    }

    return res.status(200).json({
      success: true,
      ...result.data,
    });
  } catch (error) {
    console.error("Get Cart Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load cart.",
    });
  }
};


// POST /api/cart/:storeId/items
export const addCartItem = async (req, res) => {
  try {
    await ensureCartItemSchema();
    const { storeId } = req.params;
    const { productId, quantity = 1 } = req.body || {};
    const customerId = req.customer.customer_id;

    if (!isValidUUID(storeId) || !isValidUUID(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid store or product ID.",
      });
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a whole number between 1 and 1000.",
      });
    }

    const productResult = await pool.query(
      `SELECT p.product_id, p.store_id, p.name, p.price, p.is_available, p.status,
              s.status AS store_status, u.is_active AS owner_is_active
       FROM products p
       INNER JOIN stores s ON s.store_id = p.store_id
       INNER JOIN users u ON u.user_id = s.owner_user_id
       WHERE p.product_id = $1 AND p.store_id = $2
       LIMIT 1`,
      [productId, storeId],
    );

    if (productResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found in this store.",
      });
    }

    if (
      productResult.rows[0].store_status !== "Published" ||
      !productResult.rows[0].owner_is_active
    ) {
      return res.status(400).json({
        success: false,
        message: "This store is not currently accepting orders.",
      });
    }

    if (
      !productResult.rows[0].is_available ||
      productResult.rows[0].status !== "Published"
    ) {
      return res.status(400).json({
        success: false,
        message: "This product is currently unavailable.",
      });
    }

    const cartId = await getOrCreateCart(customerId, storeId);

    await pool.query(
      `INSERT INTO customer_cart_items (cart_id, product_id, product_name, quantity)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (cart_id, product_id)
       DO UPDATE SET
         product_name = EXCLUDED.product_name,
         quantity = customer_cart_items.quantity + EXCLUDED.quantity,
         updated_at = NOW()`,
      [cartId, productId, productResult.rows[0].name, quantity],
    );

    const cartPayload = await buildCartPayload(customerId, storeId);

    return res.status(200).json({
      success: true,
      message: "Product added to cart.",
      ...(cartPayload.ok ? cartPayload.data : {}),
    });
  } catch (error) {
    console.error("Add Cart Item Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to add product to cart.",
    });
  }
};

// PATCH /api/cart/:storeId/items/:productId
export const updateCartItem = async (req, res) => {
  try {
    const { storeId, productId } = req.params;
    const { quantity } = req.body || {};
    const customerId = req.customer.customer_id;

    if (!isValidUUID(storeId) || !isValidUUID(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid store or product ID.",
      });
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a whole number between 1 and 1000.",
      });
    }

    const result = await pool.query(
      `UPDATE customer_cart_items ci
       SET quantity = $1, updated_at = NOW()
       FROM customer_carts cc
       WHERE ci.cart_id = cc.cart_id
         AND cc.customer_id = $2
         AND cc.store_id = $3
         AND ci.product_id = $4
       RETURNING ci.cart_item_id`,
      [quantity, customerId, storeId, productId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found.",
      });
    }

    const cartPayload = await buildCartPayload(customerId, storeId);

    return res.status(200).json({
      success: true,
      message: "Cart quantity updated.",
      ...(cartPayload.ok ? cartPayload.data : {}),
    });
  } catch (error) {
    console.error("Update Cart Item Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update cart quantity.",
    });
  }
};

// DELETE /api/cart/:storeId/items/:productId
export const removeCartItem = async (req, res) => {
  try {
    const { storeId, productId } = req.params;
    const customerId = req.customer.customer_id;

    if (!isValidUUID(storeId) || !isValidUUID(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid store or product ID.",
      });
    }

    const result = await pool.query(
      `DELETE FROM customer_cart_items ci
       USING customer_carts cc
       WHERE ci.cart_id = cc.cart_id
         AND cc.customer_id = $1
         AND cc.store_id = $2
         AND ci.product_id = $3
       RETURNING ci.cart_item_id`,
      [customerId, storeId, productId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found.",
      });
    }

    const cartPayload = await buildCartPayload(customerId, storeId);

    return res.status(200).json({
      success: true,
      message: "Product removed from cart.",
      ...(cartPayload.ok ? cartPayload.data : {}),
    });
  } catch (error) {
    console.error("Remove Cart Item Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to remove product from cart.",
    });
  }
};
