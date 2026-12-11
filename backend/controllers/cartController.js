import pool from "../config/db.js";

const isValidUUID = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value || "",
  );

  // Convert monetary values to cents to avoid floating-point calculation errors.
const toCents = (value) => Math.round(Number(value || 0) * 100);

const fromCents = (value) => Number((value / 100).toFixed(2));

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

// GET /api/cart/:storeId

export const getCart = async (req, res) => {
  try {
    const { storeId } = req.params;
    const customerId = req.customer.customer_id;

    // Default to delivery when fulfillment is not provided.
    const fulfillment = req.query.fulfillment || "delivery";

    if (!["delivery", "pickup"].includes(fulfillment)) {
      return res.status(400).json({
        success: false,
        message: "Invalid fulfillment type.",
      });
    }

    if (!isValidUUID(storeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid store ID.",
      });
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
       LEFT JOIN store_settings ss
         ON ss.store_id = s.store_id
       WHERE s.store_id = $1
       LIMIT 1`,
      [storeId]
    );

    if (storeResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Store not found.",
      });
    }

    const store = storeResult.rows[0];

    // Validate whether the selected fulfillment method is enabled.
if (fulfillment === "delivery" && !store.delivery_enabled) {
  return res.status(400).json({
    success: false,
    message: "Delivery is not available for this store.",
  });
}

if (fulfillment === "pickup" && !store.pickup_enabled) {
  return res.status(400).json({
    success: false,
    message: "Store pickup is not available for this store.",
  });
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

    // Load cart products when a cart exists.
    if (cartResult.rows.length > 0) {
      const cartId = cartResult.rows[0].cart_id;

      const itemsResult = await pool.query(
        `SELECT
           p.product_id,
           p.name,
           p.price,
           ci.quantity
         FROM customer_cart_items ci
         INNER JOIN products p
           ON p.product_id = ci.product_id
         WHERE ci.cart_id = $1
         ORDER BY ci.created_at ASC`,
        [cartId]
      );

      // Calculate each product's line total on the backend.
      items = itemsResult.rows.map((item) => {
        const priceCents = toCents(item.price);
        const lineTotalCents = priceCents * item.quantity;

        return {
          id: item.product_id,
          product_id: item.product_id,
          name: item.name,
          category: "Uncategorized",
          price: fromCents(priceCents),
          quantity: item.quantity,
          line_total: fromCents(lineTotalCents),
        };
      });
    }

    // Calculate subtotal on the backend.
    const subtotalCents = items.reduce(
      (total, item) => total + toCents(item.line_total),
      0
    );

    const deliveryChargeSettingCents = toCents(
      store.delivery_charge
    );

    const thresholdCents =
      store.free_delivery_threshold == null
        ? null
        : toCents(store.free_delivery_threshold);

    // Check whether the customer qualifies for free delivery.
    const isFreeDelivery =
      fulfillment === "delivery" &&
      store.delivery_enabled &&
      thresholdCents !== null &&
      thresholdCents > 0 &&
      subtotalCents >= thresholdCents;

    // Calculate delivery charge.
    const deliveryChargeCents =
      fulfillment === "delivery" &&
      store.delivery_enabled &&
      !isFreeDelivery
        ? deliveryChargeSettingCents
        : 0;

    // Calculate final total.
    const totalCents = subtotalCents + deliveryChargeCents;

    return res.status(200).json({
      success: true,

      items,

      pricing: {
        fulfillment,
        currency: store.currency,

        subtotal: fromCents(subtotalCents),

        delivery_charge: fromCents(deliveryChargeCents),

        free_delivery_threshold:
          thresholdCents === null
            ? null
            : fromCents(thresholdCents),

        is_free_delivery: isFreeDelivery,

        total: fromCents(totalCents),
      },

      fulfillment_options: {
        delivery_enabled: store.delivery_enabled,
        pickup_enabled: store.pickup_enabled,
      },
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
    const { storeId } = req.params;
    const { productId, quantity = 1 } = req.body;
    const customerId = req.customer.customer_id;

    if (!isValidUUID(storeId) || !isValidUUID(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid store or product ID.",
      });
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a positive whole number.",
      });
    }

    const productResult = await pool.query(
      `SELECT product_id, store_id, name, price, is_available
       FROM products
       WHERE product_id = $1 AND store_id = $2
       LIMIT 1`,
      [productId, storeId],
    );

    if (productResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found in this store.",
      });
    }

    if (!productResult.rows[0].is_available) {
      return res.status(400).json({
        success: false,
        message: "This product is currently unavailable.",
      });
    }

    const cartId = await getOrCreateCart(customerId, storeId);

    await pool.query(
      `INSERT INTO customer_cart_items (cart_id, product_id, quantity)
       VALUES ($1, $2, $3)
       ON CONFLICT (cart_id, product_id)
       DO UPDATE SET
         quantity = customer_cart_items.quantity + EXCLUDED.quantity,
         updated_at = NOW()`,
      [cartId, productId, quantity],
    );

    return res.status(200).json({
      success: true,
      message: "Product added to cart.",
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
    const { quantity } = req.body;
    const customerId = req.customer.customer_id;

    if (!isValidUUID(storeId) || !isValidUUID(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid store or product ID.",
      });
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a positive whole number.",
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

    return res.status(200).json({
      success: true,
      message: "Cart quantity updated.",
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

    return res.status(200).json({
      success: true,
      message: "Product removed from cart.",
    });
  } catch (error) {
    console.error("Remove Cart Item Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to remove product from cart.",
    });
  }
};
