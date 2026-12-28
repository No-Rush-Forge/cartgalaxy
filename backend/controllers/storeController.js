import bcrypt from "bcrypt";
import pool from "../config/db.js";
import supabase from "../config/supabase.js";
import { getPlatformSettings } from "../services/platformSettingsService.js";
import { ensureUserSubscription } from "../services/subscriptionService.js";
import { isValidUUID } from "../middleware/validateParams.js";

let storeEnhancementsReady = false;
async function ensureStoreEnhancementColumns() {
  if (storeEnhancementsReady) return;
  await pool.query(`
    ALTER TABLE public.store_settings
      ADD COLUMN IF NOT EXISTS announcement_enabled BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS announcement_text VARCHAR(160);
    ALTER TABLE public.products
      ADD COLUMN IF NOT EXISTS original_price NUMERIC(10, 2);
  `);
  storeEnhancementsReady = true;
}
async function fetchPublishedStoreProducts(storeId, ownerUserId) {
  const ownerSub = await ensureUserSubscription(ownerUserId);

  const productResult = await pool.query(
    `
    SELECT
      p.product_id,
      p.store_id,
      p.category_id,
      p.name,
      p.slug,
      p.description,
      p.price,
      p.original_price,
      p.is_available,
      p.status,
      p.created_at,
      c.name AS category_name
    FROM public.products p
    LEFT JOIN public.categories c
      ON c.category_id = p.category_id
     AND c.store_id = p.store_id
     AND c.is_active = TRUE
    WHERE p.store_id = $1
      AND p.status = 'Published'
    ORDER BY p.created_at DESC
    LIMIT $2
    `,
    [storeId, ownerSub.effectiveProductLimit],
  );

  const products = productResult.rows;
  const productIds = products.map((product) => product.product_id);

  const [imageResult, categoryResult] = await Promise.all([
    products.length > 0
      ? pool.query(
          `
          SELECT
            image_id,
            product_id,
            store_id,
            bucket_name,
            storage_path,
            original_filename,
            mime_type,
            display_order,
            is_primary
          FROM public.product_images
          WHERE store_id = $1
            AND product_id = ANY($2::uuid[])
          ORDER BY display_order ASC, created_at ASC
          `,
          [storeId, productIds],
        )
      : Promise.resolve({ rows: [] }),
    pool.query(
      `
      SELECT
        category_id,
        store_id,
        name,
        slug,
        description
      FROM public.categories
      WHERE store_id = $1
        AND is_active = TRUE
      ORDER BY name ASC
      `,
      [storeId],
    ),
  ]);

  const images = imageResult.rows.map((image) => {
    const { data } = supabase.storage
      .from(image.bucket_name || "product-images")
      .getPublicUrl(image.storage_path);

    return {
      ...image,
      image_url: data.publicUrl,
    };
  });

  const formattedProducts = products.map((product) => ({
    ...product,
    images: images.filter((image) => image.product_id === product.product_id),
  }));

  return {
    products: formattedProducts,
    categories: categoryResult.rows,
  };
}

// ==========================================
// GET PUBLIC STOREFRONT (COMBINED STORE + PRODUCTS)
// GET /api/store/:businessName/storefront
// ==========================================
export const getPublicStorefront = async (req, res) => {
  try {
    await ensureStoreEnhancementColumns();
    const platformSettings = await getPlatformSettings();
    if (platformSettings.maintenanceMode) {
      return res.status(503).json({
        success: false,
        maintenanceMode: true,
        message:
          "Storefronts are temporarily offline for scheduled maintenance. Please check back soon.",
      });
    }

    const { businessName } = req.params;

    const result = await pool.query(
      `
      SELECT
        s.store_id,
        s.owner_user_id,
        s.business_name,
        s.business_category,
        s.phone,
        s.email,
        s.short_description,
        s.about,
        s.address,
        s.country,
        s.state,
        s.city,
        s.postal_code,
        s.store_slug,
        s.logo_path,
        s.status,
        ss.is_open,
        ss.banner_title,
        ss.banner_subtitle,
        ss.banner_image_path,
        ss.opening_hours,
        ss.delivery_enabled,
        ss.pickup_enabled,
        ss.delivery_charge,
        ss.free_delivery_threshold,
        ss.delivery_notes,
        ss.currency,
        ss.payment_methods,
        ss.contact_links,
        ss.seo_title,
        ss.seo_description,
        COALESCE(ss.announcement_enabled, FALSE) AS announcement_enabled,
        ss.announcement_text
      FROM public.stores s
      INNER JOIN public.users u
        ON u.user_id = s.owner_user_id
      LEFT JOIN public.store_settings ss
        ON ss.store_id = s.store_id
      WHERE LOWER(TRIM(s.store_slug)) = LOWER(TRIM($1))
        AND s.status = 'Published'
        AND u.is_active = TRUE
      LIMIT 1
      `,
      [businessName],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Store not found or not published.",
      });
    }

    const { owner_user_id: ownerUserId, ...store } = result.rows[0];

    const bannerImageUrl = store.banner_image_path
      ? supabase.storage
          .from("profile-pictures")
          .getPublicUrl(store.banner_image_path).data.publicUrl
      : "";

    const logoImageUrl = store.logo_path
      ? supabase.storage
          .from("profile-pictures")
          .getPublicUrl(store.logo_path).data.publicUrl
      : "";

    const { products, categories } = await fetchPublishedStoreProducts(
      store.store_id,
      ownerUserId,
    );

    return res.status(200).json({
      success: true,
      platform_status: platformSettings.platformStatus || "Operational",
      store: {
        ...store,
        banner_image_url: bannerImageUrl,
        logo_url: logoImageUrl,
      },
      products,
      categories,
    });
  } catch (error) {
    console.error("Get Public Storefront Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve storefront.",
    });
  }
};

// ==========================================
// GET PUBLIC STORE
// GET /api/store/:businessName
// ==========================================
export const getStore = async (req, res) => {
  try {
    await ensureStoreEnhancementColumns();
    const platformSettings = await getPlatformSettings();
    if (platformSettings.maintenanceMode) {
      return res.status(503).json({
        success: false,
        maintenanceMode: true,
        message:
          "Storefronts are temporarily offline for scheduled maintenance. Please check back soon.",
      });
    }

    const { businessName } = req.params;

    const result = await pool.query(
      `
      SELECT
        s.store_id,
        s.business_name,
        s.business_category,
        s.phone,
        s.email,
        s.short_description,
        s.about,
        s.address,
        s.country,
        s.state,
        s.city,
        s.postal_code,
        s.store_slug,
        s.logo_path,
        s.status,
        ss.is_open,
        ss.banner_title,
        ss.banner_subtitle,
        ss.banner_image_path,
        ss.opening_hours,
        ss.delivery_enabled,
        ss.pickup_enabled,
        ss.delivery_charge,
        ss.free_delivery_threshold,
        ss.delivery_notes,
        ss.currency,
        ss.payment_methods,
        ss.contact_links,
        ss.seo_title,
        ss.seo_description,
        COALESCE(ss.announcement_enabled, FALSE) AS announcement_enabled,
        ss.announcement_text
      FROM public.stores s
      INNER JOIN public.users u
        ON u.user_id = s.owner_user_id
      LEFT JOIN public.store_settings ss
        ON ss.store_id = s.store_id
      WHERE LOWER(TRIM(s.store_slug)) = LOWER(TRIM($1))
        AND s.status = 'Published'
        AND u.is_active = TRUE
      LIMIT 1
      `,
      [businessName],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Store not found or not published.",
      });
    }

    const store = result.rows[0];

    let bannerImageUrl = "";

    if (store.banner_image_path) {
      const { data } = supabase.storage
        .from("profile-pictures")
        .getPublicUrl(store.banner_image_path);

      bannerImageUrl = data.publicUrl;
    }

    let logoImageUrl = "";

    if (store.logo_path) {
      const { data } = supabase.storage
        .from("profile-pictures")
        .getPublicUrl(store.logo_path);

      logoImageUrl = data.publicUrl;
    }

    return res.status(200).json({
      success: true,
      store: {
        ...store,
        banner_image_url: bannerImageUrl,
        logo_url: logoImageUrl,
      },
    });
  } catch (error) {
    console.error("Get Store Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve store.",
    });
  }
};

// ==========================================
// GET PUBLIC STORE PRODUCTS
// GET /api/store/:businessName/products
// ==========================================
export const getStoreProducts = async (req, res) => {
  try {
    const platformSettings = await getPlatformSettings();
    if (platformSettings.maintenanceMode) {
      return res.status(503).json({
        success: false,
        maintenanceMode: true,
        message:
          "Storefronts are temporarily offline for scheduled maintenance. Please check back soon.",
      });
    }
    await ensureStoreEnhancementColumns();
    const { businessName } = req.params;

    // 1. Verify that the store exists and is published.
    const storeResult = await pool.query(
      `
      SELECT s.store_id, s.owner_user_id
      FROM public.stores s
      INNER JOIN public.users u
        ON u.user_id = s.owner_user_id
      WHERE LOWER(TRIM(s.store_slug)) = LOWER(TRIM($1))
        AND s.status = 'Published'
        AND u.is_active = TRUE
      LIMIT 1
      `,
      [businessName],
    );

    if (storeResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Store not found or not published.",
      });
    }

    const storeId = storeResult.rows[0].store_id;
    const { products: formattedProducts, categories } =
      await fetchPublishedStoreProducts(
        storeId,
        storeResult.rows[0].owner_user_id,
      );

    return res.status(200).json({
      success: true,
      products: formattedProducts,
      categories,
    });
  } catch (error) {
    console.error("Get Public Store Products Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve store products.",
    });
  }
};

// ==========================================
// GET LOGGED-IN OWNER'S STORES
// GET /api/store/my-stores
// ==========================================
export const getMyStores = async (req, res) => {
  try {
    const ownerUserId = req.user.user_id;

    const result = await pool.query(
      `
      SELECT
        s.*,
        ss.is_open,
        ss.banner_title,
        ss.banner_subtitle,
        ss.currency,
        (SELECT COUNT(*)::INTEGER FROM public.products p WHERE p.store_id = s.store_id) AS products_count,
        (SELECT COUNT(*)::INTEGER FROM public.customer_orders o WHERE o.store_id = s.store_id) AS orders_count,
        (SELECT COUNT(DISTINCT o.customer_id)::INTEGER FROM public.customer_orders o WHERE o.store_id = s.store_id) AS customers_count
      FROM public.stores s
      LEFT JOIN public.store_settings ss
        ON ss.store_id = s.store_id
      WHERE s.owner_user_id = $1
      ORDER BY s.created_at DESC
      `,
      [ownerUserId],
    );

    const stores = result.rows.map((store) => {
      let logoUrl = "";

      if (store.logo_path) {
        const { data } = supabase.storage
          .from("profile-pictures")
          .getPublicUrl(store.logo_path);

        logoUrl = data.publicUrl;
      }

      return {
        ...store,
        logo_url: logoUrl,
      };
    });

    return res.status(200).json({
      success: true,
      stores,
    });
  } catch (error) {
    console.error("Get My Stores Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve your stores.",
    });
  }
};

// ==========================================
// CREATE STORE
// POST /api/store
// ==========================================
export const createStore = async (req, res) => {
  const client = await pool.connect();

  try {
    const platformSettings = await getPlatformSettings();
    if (!platformSettings.allowNewStores) {
      return res.status(403).json({
        success: false,
        message:
          "Creating new stores is currently paused by the administrator.",
      });
    }

    const ownerUserId = req.user.user_id;

    const {
      business_name,
      business_category,
      phone,
      email,
      short_description,
      about,
      address,
      country,
      state,
      city,
      postal_code,
      store_slug,
    } = req.body;

    if (!business_name?.trim() || !store_slug?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Business name and store URL are required.",
      });
    }

    const cleanSlug = store_slug.trim().toLowerCase();
    if (
      cleanSlug.length < 3 ||
      cleanSlug.length > 30 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Store URL must be 3–30 characters and contain only lowercase letters, numbers, and hyphens.",
      });
    }

    await client.query("BEGIN");

    const storeResult = await client.query(
      `
      INSERT INTO public.stores (
        owner_user_id,
        business_name,
        business_category,
        phone,
        email,
        short_description,
        about,
        address,
        country,
        state,
        city,
        postal_code,
        store_slug
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11, $12, $13
      )
      RETURNING *
      `,
      [
        ownerUserId,
        business_name.trim(),
        business_category || null,
        phone || null,
        email || null,
        short_description || null,
        about || null,
        address || null,
        country || null,
        state || null,
        city || null,
        postal_code || null,
        store_slug.trim().toLowerCase(),
      ],
    );

    const store = storeResult.rows[0];

    await client.query(
      `
      INSERT INTO public.store_settings (store_id)
      VALUES ($1)
      `,
      [store.store_id],
    );

    await client.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Store created successfully.",
      store,
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Create Store Error:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "This store URL is already taken. Please choose another.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to create store.",
    });
  } finally {
    client.release();
  }
};

// ==========================================
// UPDATE STORE
// PUT /api/store/:storeId
// ==========================================
export const updateStore = async (req, res) => {
  try {
    const { storeId } = req.params;
    const ownerUserId = req.user.user_id;

    const {
      business_name,
      business_category,
      phone,
      email,
      short_description,
      about,
      address,
      country,
      state,
      city,
      postal_code,
      store_slug,
    } = req.body;

    if (!business_name?.trim() || !store_slug?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Business name and store URL are required.",
      });
    }

    const cleanSlug = store_slug.trim().toLowerCase();
    if (
      cleanSlug.length < 3 ||
      cleanSlug.length > 30 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Store URL must be 3–30 characters and contain only lowercase letters, numbers, and hyphens.",
      });
    }

    const result = await pool.query(
      `
      UPDATE public.stores
      SET
        business_name = $1,
        business_category = $2,
        phone = $3,
        email = $4,
        short_description = $5,
        about = $6,
        address = $7,
        country = $8,
        state = $9,
        city = $10,
        postal_code = $11,
        store_slug = $12,
        updated_at = CURRENT_TIMESTAMP
      WHERE store_id = $13
        AND owner_user_id = $14
      RETURNING *
      `,
      [
        business_name.trim(),
        business_category || null,
        phone || null,
        email || null,
        short_description || null,
        about || null,
        address || null,
        country || null,
        state || null,
        city || null,
        postal_code || null,
        store_slug.trim().toLowerCase(),
        storeId,
        ownerUserId,
      ],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Store not found or you do not have permission to update it.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Store updated successfully.",
      store: result.rows[0],
    });
  } catch (error) {
    console.error("Update Store Error:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "This store URL is already taken.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to update store.",
    });
  }
};

// ==========================================
// GET STORE PRODUCT
// GET /api/store/:businessName/products/:productId
// Products database will be connected in the
// Products implementation step.
// ==========================================
export const getStoreProduct = async (req, res) => {
  try {
    const { businessName, productId } = req.params;

    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        productId || ""
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID.",
      });
    }

    await ensureStoreEnhancementColumns();

    const result = await pool.query(
      `
      SELECT
        p.*,
        c.name AS category_name,
        s.business_name,
        s.store_slug
      FROM public.products p
      INNER JOIN public.stores s
        ON s.store_id = p.store_id
      INNER JOIN public.users u
        ON u.user_id = s.owner_user_id
      LEFT JOIN public.categories c
        ON c.category_id = p.category_id
       AND c.store_id = p.store_id
       AND c.is_active = TRUE
      WHERE LOWER(TRIM(s.store_slug)) = LOWER(TRIM($1))
        AND s.status = 'Published'
        AND u.is_active = TRUE
        AND p.product_id = $2
        AND p.status = 'Published'
      LIMIT 1
      `,
      [businessName, productId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    const imagesResult = await pool.query(
      `SELECT image_id, bucket_name, storage_path, display_order, is_primary
       FROM public.product_images
       WHERE product_id = $1
       ORDER BY display_order ASC, created_at ASC`,
      [productId]
    );

    const images = imagesResult.rows.map((img) => {
      const { data } = supabase.storage
        .from(img.bucket_name || "product-images")
        .getPublicUrl(img.storage_path);
      return { ...img, image_url: data.publicUrl };
    });

    return res.status(200).json({
      success: true,
      product: {
        ...result.rows[0],
        images,
      },
    });
  } catch (error) {
    console.error("Get Public Store Product Error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve product.",
    });
  }
};

// GET STORE SETTINGS
// GET /api/store/:storeId/settings

export const getStoreSettings = async (req, res) => {
  try {
    const { storeId } = req.params;
    const ownerUserId = req.user.user_id;

    const result = await pool.query(
      `
      SELECT
        s.status,
        s.about,
        ss.*
      FROM public.stores s
      INNER JOIN public.store_settings ss
        ON ss.store_id = s.store_id
      WHERE s.store_id = $1
        AND s.owner_user_id = $2
      `,
      [storeId, ownerUserId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Store not found or access denied.",
      });
    }

    const settings = result.rows[0];

    let bannerImageUrl = "";

    if (settings.banner_image_path) {
      const { data } = supabase.storage
        .from("profile-pictures")
        .getPublicUrl(settings.banner_image_path);

      bannerImageUrl = data.publicUrl;
    }

    return res.status(200).json({
      success: true,
      settings: {
        ...settings,
        banner_image_url: bannerImageUrl,
      },
    });
  } catch (error) {
    console.error("Get Store Settings Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve store settings.",
    });
  }
};

// UPDATE STORE SETTINGS
// PUT /api/store/:storeId/settings

export const updateStoreSettings = async (req, res) => {
  const client = await pool.connect();

  try {
    const { storeId } = req.params;
    const ownerUserId = req.user.user_id;

    const {
      status,
      about,
      isOpen,
      bannerTitle,
      bannerSubtitle,
      hours,
      deliveryAvailable,
      pickupAvailable,
      deliveryCharge,
      freeDeliveryThreshold,
      deliveryNotes,
      currency,
      paymentMethods,
      contact,
      seoTitle,
      seoDescription,
      announcementEnabled,
      announcementText,
    } = req.body;

    await ensureStoreEnhancementColumns();

    if (!["Draft", "Published"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid store status.",
      });
    }

    if (!["INR", "USD", "AED"].includes(currency)) {
      return res.status(400).json({
        success: false,
        message: "Invalid store currency.",
      });
    }

    if (
      typeof isOpen !== "boolean" ||
      typeof deliveryAvailable !== "boolean" ||
      typeof pickupAvailable !== "boolean"
    ) {
      return res.status(400).json({
        success: false,
        message: "isOpen, deliveryAvailable, and pickupAvailable must be booleans.",
      });
    }

    const isPlainObject = (val) =>
      val !== null && typeof val === "object" && !Array.isArray(val);

    if (
      (hours !== undefined && !isPlainObject(hours)) ||
      (contact !== undefined && !isPlainObject(contact))
    ) {
      return res.status(400).json({
        success: false,
        message: "hours and contact must be JSON objects.",
      });
    }

    if (
      !Number.isFinite(Number(deliveryCharge)) ||
      Number(deliveryCharge) < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid delivery charge.",
      });
    }

    const freeDeliveryThresholdValue =
  freeDeliveryThreshold === "" || freeDeliveryThreshold == null
    ? null
    : Number(freeDeliveryThreshold);

if (
  freeDeliveryThresholdValue !== null &&
  (
    !Number.isFinite(freeDeliveryThresholdValue) ||
    freeDeliveryThresholdValue < 0
  )
) {
  return res.status(400).json({
    success: false,
    message: "Invalid free delivery threshold.",
  });
}

    const allowedPaymentMethods = ["cash", "upi", "bankTransfer", "cod"];

    if (
      !Array.isArray(paymentMethods) ||
      paymentMethods.some((method) => !allowedPaymentMethods.includes(method))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment methods.",
      });
    }

    await client.query("BEGIN");

    const currentStoreRes = await client.query(
      `SELECT status
       FROM public.stores
       WHERE store_id = $1
         AND owner_user_id = $2
       FOR UPDATE`,
      [storeId, ownerUserId]
    );

    if (currentStoreRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Store not found or access denied.",
      });
    }

    if (currentStoreRes.rows[0].status === "Suspended") {
      await client.query("ROLLBACK");
      return res.status(403).json({
        success: false,
        message:
          "This store has been suspended by an administrator and cannot be republished.",
      });
    }

    const storeResult = await client.query(
      `
      UPDATE public.stores
      SET
        status = $1,
        about = $2,
        updated_at = CURRENT_TIMESTAMP
      WHERE store_id = $3
        AND owner_user_id = $4
      RETURNING store_id
      `,
      [status, about || null, storeId, ownerUserId],
    );

    if (storeResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Store not found or access denied.",
      });
    }

    await client.query(
  `
    UPDATE public.store_settings
    SET
      is_open = $1,
      banner_title = $2,
      banner_subtitle = $3,
      opening_hours = $4::jsonb,
      delivery_enabled = $5,
      pickup_enabled = $6,
      delivery_charge = $7,
      free_delivery_threshold = $8,
      delivery_notes = $9,
      currency = $10,
      payment_methods = $11,
      contact_links = $12::jsonb,
      seo_title = $13,
      seo_description = $14,
      announcement_enabled = $15,
      announcement_text = $16,
      updated_at = CURRENT_TIMESTAMP
    WHERE store_id = $17
  `,
  [
    isOpen,
    bannerTitle || null,
    bannerSubtitle || null,
    JSON.stringify(hours || {}),
    deliveryAvailable,
    pickupAvailable,
    Number(deliveryCharge),
    freeDeliveryThresholdValue,
    deliveryNotes || null,
    currency,
    paymentMethods,
    JSON.stringify(contact || {}),
    seoTitle || null,
    seoDescription || null,
    Boolean(announcementEnabled),
    announcementText ? String(announcementText).trim().slice(0, 160) : null,
    storeId,
  ],
);

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: "Store settings updated successfully.",
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Update Store Settings Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update store settings.",
    });
  } finally {
    client.release();
  }
};

export const checkStoreSlugAvailability = async (req, res) => {
  try {
    const { slug, storeId } = req.query;
    const ownerUserId = req.user.user_id;

    const normalizedSlug = String(slug || "")
      .trim()
      .toLowerCase();

    if (!normalizedSlug) {
      return res.status(400).json({
        success: false,
        message: "Store URL is required.",
      });
    }

    if (
      normalizedSlug.length < 3 ||
      normalizedSlug.length > 30 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalizedSlug)
    ) {
      return res.status(400).json({
        success: false,
        available: false,
        message:
          "Store URL must be 3–30 characters (lowercase letters, numbers, and hyphens only).",
      });
    }

    // Verify ownership when editing an existing store.
    if (storeId) {
      if (!isValidUUID(storeId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid store ID.",
        });
      }
      const ownedStore = await pool.query(
        `SELECT store_id
         FROM public.stores
         WHERE store_id = $1
           AND owner_user_id = $2`,
        [storeId, ownerUserId],
      );

      if (ownedStore.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Store not found or access denied.",
        });
      }
    }

    const result = await pool.query(
      `SELECT EXISTS (
         SELECT 1
         FROM public.stores
         WHERE LOWER(TRIM(store_slug)) = $1
           AND ($2::uuid IS NULL OR store_id <> $2::uuid)
       ) AS is_taken`,
      [normalizedSlug, storeId || null],
    );

    const available = !result.rows[0].is_taken;

    return res.status(200).json({
      success: true,
      available,
      message: available
        ? "Store URL is available."
        : "This store URL is already taken.",
    });
  } catch (error) {
    console.error("Check Store Slug Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to check Store URL availability.",
    });
  }
};

function extractSupabaseStorageObject(url) {
  if (!url || typeof url !== "string") return null;
  const marker = "/storage/v1/object/public/";
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const rest = url.slice(idx + marker.length);
  const slashIdx = rest.indexOf("/");
  if (slashIdx === -1) return null;
  return {
    bucket: rest.slice(0, slashIdx),
    path: decodeURIComponent(rest.slice(slashIdx + 1)),
  };
}

export const deleteStore = async (req, res) => {
  const userId = req.user?.user_id;
  const { storeId } = req.params;
  const password = String(req.body?.password || "");

  if (!userId) {
    return res.status(401).json({ success: false, message: "Unauthorized." });
  }
  if (!isValidUUID(storeId)) {
    return res.status(400).json({ success: false, message: "Invalid store ID." });
  }
  if (!password.trim()) {
    return res.status(400).json({
      success: false,
      message: "Please enter your current password.",
    });
  }

  const runOptionalDelete = async (client, sql, params) => {
    await client.query("SAVEPOINT optional_del");
    try {
      await client.query(sql, params);
      await client.query("RELEASE SAVEPOINT optional_del");
    } catch {
      await client.query("ROLLBACK TO SAVEPOINT optional_del");
    }
  };

  const client = await pool.connect();
  try {
    const userRes = await client.query(
      `SELECT password_hash FROM public.users WHERE user_id = $1 LIMIT 1`,
      [userId]
    );
    if (userRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    const isPasswordValid = await bcrypt.compare(
      password,
      userRes.rows[0].password_hash || ""
    );
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Incorrect password. Please try again.",
      });
    }

    await client.query("BEGIN");

    const storeRes = await client.query(
      `SELECT store_id, logo_path FROM public.stores WHERE store_id = $1 AND owner_user_id = $2`,
      [storeId, userId]
    );
    if (storeRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Store not found." });
    }

    const settingsRes = await client.query(
      `SELECT banner_image_path FROM public.store_settings WHERE store_id = $1`,
      [storeId]
    );
    const productImgRes = await client.query(
      `SELECT bucket_name, storage_path FROM public.product_images WHERE store_id = $1`,
      [storeId]
    );

    const storageByBucket = new Map();
    const addStoragePath = (bucket, storagePath) => {
      if (!bucket || !storagePath) return;
      if (!storageByBucket.has(bucket)) storageByBucket.set(bucket, []);
      storageByBucket.get(bucket).push(storagePath);
    };

    addStoragePath("profile-pictures", storeRes.rows[0]?.logo_path);
    addStoragePath("profile-pictures", settingsRes.rows[0]?.banner_image_path);
    for (const img of productImgRes.rows) {
      addStoragePath(img.bucket_name || "product-images", img.storage_path);
    }

    // Delete optional / analytics / moderation records safely using SAVEPOINT
    await runOptionalDelete(client, `DELETE FROM public.image_moderation_logs WHERE store_id = $1`, [storeId]);
    await runOptionalDelete(client, `DELETE FROM public.page_views WHERE store_id = $1`, [storeId]);
    await runOptionalDelete(client, `DELETE FROM public.store_analytics WHERE store_id = $1`, [storeId]);

    // Delete customer carts & orders for this store
    await runOptionalDelete(
      client,
      `DELETE FROM public.customer_cart_items WHERE cart_id IN (SELECT cart_id FROM public.customer_carts WHERE store_id = $1)`,
      [storeId]
    );
    await runOptionalDelete(client, `DELETE FROM public.customer_carts WHERE store_id = $1`, [storeId]);
    await runOptionalDelete(
      client,
      `DELETE FROM public.customer_order_items WHERE order_id IN (SELECT order_id FROM public.customer_orders WHERE store_id = $1)`,
      [storeId]
    );
    await runOptionalDelete(client, `DELETE FROM public.customer_orders WHERE store_id = $1`, [storeId]);

    // Delete catalog, settings, and store
    await client.query(`DELETE FROM public.product_images WHERE store_id = $1`, [storeId]);
    await client.query(`DELETE FROM public.products WHERE store_id = $1`, [storeId]);
    await client.query(`DELETE FROM public.categories WHERE store_id = $1`, [storeId]);
    await client.query(`DELETE FROM public.store_settings WHERE store_id = $1`, [storeId]);
    await client.query(`DELETE FROM public.stores WHERE store_id = $1 AND owner_user_id = $2`, [storeId, userId]);

    await client.query("COMMIT");

    // Best-effort cleanup of Supabase Storage files
    for (const [bucket, paths] of storageByBucket.entries()) {
      if (paths.length > 0) {
        await supabase.storage.from(bucket).remove(paths).catch(() => {});
      }
    }

    return res.status(200).json({
      success: true,
      message: "Store and all associated data deleted permanently.",
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Delete Store Error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to delete store. Please try again.",
    });
  } finally {
    client.release();
  }
};
