import { randomUUID } from "crypto";
import pool from "../config/db.js";
import supabase from "../config/supabase.js";
import { processProductImage } from "../utils/productImageUtils.js";
import { recordModerationLog } from "../services/imageModerationService.js";
import { ensureUserSubscription } from "../services/subscriptionService.js";
import { isValidUUID } from "../middleware/validateParams.js";

const BUCKET_NAME = "product-images";
const MAX_IMAGES_PER_PRODUCT = 3;

let originalPriceReady = false;
async function ensureOriginalPriceColumn() {
  if (originalPriceReady) return;
  await pool.query(
    `ALTER TABLE public.products ADD COLUMN IF NOT EXISTS original_price NUMERIC(10, 2);`
  );
  originalPriceReady = true;
}

// --------------------------------------------------
// Helper: Generate a URL-friendly slug
// --------------------------------------------------
const generateSlug = (value) => {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
};

// --------------------------------------------------
// Helper: Generate a unique category slug
// --------------------------------------------------
const generateUniqueCategorySlug = async (name, excludeCategoryId = null) => {
  const baseSlug = generateSlug(name);

  if (!baseSlug) {
    return null;
  }

  const values = [baseSlug];

  let query = `
    SELECT category_id
    FROM categories
    WHERE slug = $1
  `;

  if (excludeCategoryId) {
    values.push(excludeCategoryId);
    query += ` AND category_id <> $2`;
  }

  query += ` LIMIT 1`;

  const result = await pool.query(query, values);

  if (result.rows.length === 0) {
    return baseSlug;
  }

  return `${baseSlug}-${randomUUID().slice(0, 8)}`;
};

// --------------------------------------------------
// Helper: Get public image URL
// --------------------------------------------------
const getImageUrl = (image) => {
  const { data } = supabase.storage
    .from(image.bucket_name || BUCKET_NAME)
    .getPublicUrl(image.storage_path);

  return data.publicUrl;
};

// --------------------------------------------------
// Helper: Add image URLs to product images
// --------------------------------------------------
const formatImages = (images) => {
  return images.map((image) => ({
    ...image,
    image_url: getImageUrl(image),
  }));
};

// --------------------------------------------------
// Helper: Check store ownership
// --------------------------------------------------
const verifyStoreOwnership = async (storeId, userId) => {
  const result = await pool.query(
    `
    SELECT store_id
    FROM stores
    WHERE store_id = $1
      AND owner_user_id = $2
    LIMIT 1
    `,
    [storeId, userId],
  );

  return result.rows.length > 0;
};

// --------------------------------------------------
// Helper: Check category belongs to the store
// --------------------------------------------------
const verifyCategory = async (categoryId, storeId) => {
  if (!categoryId) {
    return true;
  }

  if (!isValidUUID(categoryId)) {
    return false;
  }

  const result = await pool.query(
    `
    SELECT category_id
    FROM categories
    WHERE category_id = $1
      AND store_id = $2
      AND is_active = TRUE
    LIMIT 1
    `,
    [categoryId, storeId],
  );

  return result.rows.length > 0;
};

// --------------------------------------------------
// Helper: Get product images
// --------------------------------------------------
const getProductImages = async (productId) => {
  const result = await pool.query(
    `
    SELECT
      image_id,
      product_id,
      store_id,
      storage_provider,
      bucket_name,
      storage_path,
      original_filename,
      mime_type,
      file_size,
      width,
      height,
      display_order,
      is_primary,
      created_at
    FROM product_images
    WHERE product_id = $1
    ORDER BY display_order ASC, created_at ASC
    `,
    [productId],
  );

  return formatImages(result.rows);
};

// --------------------------------------------------
// Helper: Upload images to Supabase Storage
// --------------------------------------------------
const uploadImagesToStorage = async (files, storeId, productId, userId = null) => {
  const uploadedImages = [];

  try {
    for (const file of files) {
      const processed = await processProductImage(file, { userId, storeId });

      const storagePath = `${storeId}/${productId}/${processed.filename}`;

      const { error } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(storagePath, processed.buffer, {
          contentType: processed.mimeType,
          upsert: false,
        });

      if (error) {
        throw new Error(error.message);
      }

      const { data: publicUrlData } = supabase.storage
        .from(BUCKET_NAME)
        .getPublicUrl(storagePath);

      await recordModerationLog({
        userId,
        storeId,
        productId,
        uploadType: "product_image",
        bucketName: BUCKET_NAME,
        storagePath,
        imageUrl: publicUrlData.publicUrl,
        status: processed.moderation?.status || "approved",
        provider: processed.moderation?.provider || "unknown",
        category: processed.moderation?.category || null,
        reason: processed.moderation?.reason || null,
      });

      uploadedImages.push({
        storage_provider: "supabase",
        bucket_name: BUCKET_NAME,
        storage_path: storagePath,
        original_filename: file.originalname,
        mime_type: processed.mimeType,
        file_size: processed.fileSize,
        width: processed.width,
        height: processed.height,
      });
    }

    return uploadedImages;
  } catch (error) {
    // Remove files already uploaded if a later upload fails.
    if (uploadedImages.length > 0) {
      const paths = uploadedImages.map((image) => image.storage_path);

      await supabase.storage.from(BUCKET_NAME).remove(paths);
    }

    throw error;
  }
};

// --------------------------------------------------
// Helper: Save image metadata in PostgreSQL
// --------------------------------------------------
const saveImageMetadata = async (
  client,
  images,
  storeId,
  productId,
  existingImageCount = 0,
) => {
  for (let index = 0; index < images.length; index++) {
    const image = images[index];

    const isFirstImage = existingImageCount === 0 && index === 0;

    await client.query(
      `
      INSERT INTO product_images (
        product_id,
        store_id,
        storage_provider,
        bucket_name,
        storage_path,
        original_filename,
        mime_type,
        file_size,
        width,
        height,
        display_order,
        is_primary
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11, $12
      )
      `,
      [
        productId,
        storeId,
        image.storage_provider,
        image.bucket_name,
        image.storage_path,
        image.original_filename,
        image.mime_type,
        image.file_size,
        image.width,
        image.height,
        existingImageCount + index,
        isFirstImage,
      ],
    );
  }
};

// ==================================================
// 1. CREATE PRODUCT
// ==================================================
export const createProduct = async (req, res) => {
  const client = await pool.connect();
  const uploadedImages = [];

  try {
    const { storeId } = req.params;
    const userId = req.user.user_id;

    const {
      name,
      description,
      category_id,
      sku,
      price,
      original_price,
      is_available = true,
      status = "Draft",
    } = req.body;

    const files = req.files || [];

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Product name is required.",
      });
    }

    if (price === undefined || price === null || price === "") {
      return res.status(400).json({
        success: false,
        message: "Product price is required.",
      });
    }

    const parsedPrice = Number(price);

    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid product price.",
      });
    }

    let parsedOriginalPrice = null;
    if (
      original_price !== undefined &&
      original_price !== null &&
      String(original_price).trim() !== ""
    ) {
      parsedOriginalPrice = Number(original_price);
      if (!Number.isFinite(parsedOriginalPrice) || parsedOriginalPrice < 0) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid MRP / original price.",
        });
      }
      if (parsedOriginalPrice <= parsedPrice) {
        return res.status(400).json({
          success: false,
          message: "Original price (MRP) must be greater than selling price.",
        });
      }
    }

    await ensureOriginalPriceColumn();

    if (!["Draft", "Published", "Archived"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product status.",
      });
    }

    if (status === "Published" && files.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please upload at least one product image before publishing.",
      });
    }

    if (files.length > MAX_IMAGES_PER_PRODUCT) {
      return res.status(400).json({
        success: false,
        message: "Maximum 3 images are allowed per product.",
      });
    }

    const storeExists = await verifyStoreOwnership(storeId, userId);

    if (!storeExists) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this store.",
      });
    }

    // Enforce effective product limit (10 on Free Forever/Expired, or active plan limit)
    const subscription = await ensureUserSubscription(userId);
    const maxAllowedImages = Number(subscription.maxImagesPerProduct || 1);
    if (files.length > maxAllowedImages) {
      return res.status(403).json({
        success: false,
        message: `You can upload up to ${maxAllowedImages} image${maxAllowedImages === 1 ? "" : "s"} per product on your current plan. Upgrade in Subscriptions to upload up to 3 images per product.`,
      });
    }
    const productCountRes = await pool.query(
      `SELECT COUNT(*)::INTEGER AS total
       FROM products p
       INNER JOIN stores s ON s.store_id = p.store_id
       WHERE s.owner_user_id = $1`,
      [userId],
    );
    const totalProducts = productCountRes.rows[0]?.total || 0;
    if (totalProducts >= subscription.effectiveProductLimit) {
      return res.status(403).json({
        success: false,
        message:
          subscription.isFreeForever || subscription.isExpired
            ? `You have reached the Free Forever limit of ${subscription.effectiveProductLimit} products. Claim the 30-day Free Plan or upgrade in Subscriptions to add more.`
            : `You have reached your plan limit of ${subscription.effectiveProductLimit} products. Upgrade your plan in Subscriptions to add more.`,
      });
    }

    const categoryExists = await verifyCategory(category_id, storeId);

    if (!categoryExists) {
      return res.status(400).json({
        success: false,
        message: "Invalid category selected.",
      });
    }

    const baseSlug = generateSlug(name);

    if (!baseSlug) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid product name.",
      });
    }

    // A unique suffix prevents slug conflicts between products.
    const slug = `${baseSlug}-${randomUUID().slice(0, 8)}`;

    await client.query("BEGIN");

    await client.query(
      `SELECT user_id FROM users WHERE user_id = $1 FOR UPDATE`,
      [userId],
    );

    const lockedProductCountRes = await client.query(
      `SELECT COUNT(*)::INTEGER AS total
       FROM products p
       INNER JOIN stores s ON s.store_id = p.store_id
       WHERE s.owner_user_id = $1`,
      [userId],
    );
    if ((lockedProductCountRes.rows[0]?.total || 0) >= subscription.effectiveProductLimit) {
      await client.query("ROLLBACK");
      return res.status(403).json({
        success: false,
        message:
          subscription.isFreeForever || subscription.isExpired
            ? `You have reached the Free Forever limit of ${subscription.effectiveProductLimit} products. Claim the 30-day Free Plan or upgrade in Subscriptions to add more.`
            : `You have reached your plan limit of ${subscription.effectiveProductLimit} products. Upgrade your plan in Subscriptions to add more.`,
      });
    }

    const productResult = await client.query(
      `
      INSERT INTO products (
        store_id,
        category_id,
        name,
        slug,
        description,
        sku,
        price,
        original_price,
        is_available,
        status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
      `,
      [
        storeId,
        category_id || null,
        name.trim(),
        slug,
        description || null,
        sku?.trim() || null,
        parsedPrice,
        parsedOriginalPrice,
        is_available === true || is_available === "true",
        status,
      ],
    );

    const product = productResult.rows[0];

    // Upload images only after product creation.
    if (files.length > 0) {
      const images = await uploadImagesToStorage(
        files,
        storeId,
        product.product_id,
        userId,
      );

      uploadedImages.push(...images);

      await saveImageMetadata(client, images, storeId, product.product_id);
    }

    await client.query("COMMIT");

    const productImages = await getProductImages(product.product_id);

    return res.status(201).json({
      success: true,
      message: "Product created successfully.",
      product: {
        ...product,
        images: productImages,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");

    if (uploadedImages.length > 0) {
      await supabase.storage
        .from(BUCKET_NAME)
        .remove(uploadedImages.map((image) => image.storage_path));
    }

    console.error("Create Product Error:", error);

    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "A product with this SKU already exists in this store.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create product.",
    });
  } finally {
    client.release();
  }
};

// ==================================================
// 2. GET ALL PRODUCTS FOR A STORE
// ==================================================
export const getProducts = async (req, res) => {
  try {
    const { storeId } = req.params;
    const userId = req.user.user_id;

    const {
      search = "",
      category_id,
      status,
      page = 1,
      limit = 20,
    } = req.query;

    const storeExists = await verifyStoreOwnership(storeId, userId);

    if (!storeExists) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this store.",
      });
    }

    const subscription = await ensureUserSubscription(userId);
    const maxAllowedImages = Number(subscription.maxImagesPerProduct || 1);

    const pageNumber = Math.max(1, parseInt(page, 10) || 1);
    const limitNumber = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

    const offset = (pageNumber - 1) * limitNumber;

    const conditions = ["p.store_id = $1"];
    const values = [storeId];

    if (search.trim()) {
      values.push(`%${search.trim()}%`);
      conditions.push(
        `(p.name ILIKE $${values.length}
          OR p.sku ILIKE $${values.length})`,
      );
    }

    if (category_id) {
      if (!isValidUUID(category_id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid category_id.",
        });
      }
      values.push(category_id);
      conditions.push(`p.category_id = $${values.length}`);
    }

    if (status) {
      values.push(status);
      conditions.push(`p.status = $${values.length}`);
    }

    const whereClause = conditions.join(" AND ");

    const countResult = await pool.query(
      `
      SELECT COUNT(*)::INTEGER AS total
      FROM products p
      WHERE ${whereClause}
      `,
      values,
    );

    const total = countResult.rows[0].total;

    const productResult = await pool.query(
      `
      SELECT
        p.*,
        c.name AS category_name
      FROM products p
      LEFT JOIN categories c
        ON c.category_id = p.category_id
       AND c.store_id = p.store_id
      WHERE ${whereClause}
      ORDER BY p.created_at DESC
      LIMIT $${values.length + 1}
      OFFSET $${values.length + 2}
      `,
      [...values, limitNumber, offset],
    );

    const products = productResult.rows;

    let images = [];

    if (products.length > 0) {
      const productIds = products.map((product) => product.product_id);

      const imageResult = await pool.query(
        `
        SELECT *
        FROM product_images
        WHERE product_id = ANY($1::uuid[])
        ORDER BY display_order ASC, created_at ASC
        `,
        [productIds],
      );

      images = imageResult.rows;
    }

    const formattedProducts = products.map((product) => ({
      ...product,
      images: formatImages(
        images.filter((image) => image.product_id === product.product_id),
      ),
    }));

    return res.status(200).json({
      success: true,
      products: formattedProducts,
      pagination: {
        total,
        page: pageNumber,
        limit: limitNumber,
        totalPages: Math.ceil(total / limitNumber),
      },
    });
  } catch (error) {
    console.error("Get Products Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve products.",
    });
  }
};

export const getCategories = async (req, res) => {
  try {
    const { storeId } = req.params;
    const userId = req.user.user_id;

    const storeExists = await verifyStoreOwnership(storeId, userId);

    if (!storeExists) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this store.",
      });
    }

    const subscription = await ensureUserSubscription(userId);
    const maxAllowedImages = Number(subscription.maxImagesPerProduct || 1);

    const result = await pool.query(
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
    );

    return res.status(200).json({
      success: true,
      categories: result.rows,
    });
  } catch (error) {
    console.error("Get Categories Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve categories.",
    });
  }
};

// ==================================================
// GET ALL CATEGORIES FOR CATEGORY MANAGEMENT
// ==================================================
export const getManageCategories = async (req, res) => {
  try {
    const { storeId } = req.params;
    const userId = req.user.user_id;

    const storeExists = await verifyStoreOwnership(storeId, userId);

    if (!storeExists) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this store.",
      });
    }

    const subscription = await ensureUserSubscription(userId);
    const maxAllowedImages = Number(subscription.maxImagesPerProduct || 1);

    const result = await pool.query(
      `
      SELECT
        category_id,
        store_id,
        name,
        slug,
        description,
        is_active,
        created_at,
        updated_at
      FROM public.categories
      WHERE store_id = $1
      ORDER BY created_at DESC
      `,
      [storeId],
    );

    return res.status(200).json({
      success: true,
      categories: result.rows,
    });
  } catch (error) {
    console.error("Get Manage Categories Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve categories.",
    });
  }
};

// ==================================================
// CREATE CATEGORY
// ==================================================
export const createCategory = async (req, res) => {
  try {
    const { storeId } = req.params;
    const userId = req.user.user_id;

    const { name, description = "", is_active = true } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Category name is required.",
      });
    }

    const storeExists = await verifyStoreOwnership(storeId, userId);

    if (!storeExists) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this store.",
      });
    }

    const subscription = await ensureUserSubscription(userId);
    const maxAllowedImages = Number(subscription.maxImagesPerProduct || 1);

    const categoryName = name.trim();

    // Prevent duplicate category names within the same store.
    const duplicateResult = await pool.query(
      `
      SELECT category_id
      FROM categories
      WHERE store_id = $1
        AND LOWER(name) = LOWER($2)
      LIMIT 1
      `,
      [storeId, categoryName],
    );

    if (duplicateResult.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "This category already exists.",
      });
    }

    const slug = await generateUniqueCategorySlug(categoryName);

    if (!slug) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid category name.",
      });
    }

    const result = await pool.query(
      `
      INSERT INTO public.categories (
        store_id,
        name,
        slug,
        description,
        is_active
      )
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
      `,
      [
        storeId,
        categoryName,
        slug,
        description.trim() || null,
        is_active === true || is_active === "true",
      ],
    );

    return res.status(201).json({
      success: true,
      message: "Category created successfully.",
      category: result.rows[0],
    });
  } catch (error) {
    console.error("Create Category Error:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "This category already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create category.",
    });
  }
};

// ==================================================
// UPDATE CATEGORY
// ==================================================
export const updateCategory = async (req, res) => {
  try {
    const { storeId, categoryId } = req.params;
    const userId = req.user.user_id;

    const { name, description = "", is_active = true } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Category name is required.",
      });
    }

    const storeExists = await verifyStoreOwnership(storeId, userId);

    if (!storeExists) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this store.",
      });
    }

    const subscription = await ensureUserSubscription(userId);

    const existingResult = await pool.query(
      `
      SELECT category_id
      FROM categories
      WHERE category_id = $1
        AND store_id = $2
      LIMIT 1
      `,
      [categoryId, storeId],
    );

    if (existingResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Category not found.",
      });
    }


// Prevent deactivation when active products use this category.
if (is_active === false || is_active === "false") {
  const assignedProductsResult = await pool.query(
    `
    SELECT COUNT(*)::INTEGER AS total
    FROM public.products
    WHERE store_id = $1
      AND category_id = $2
      AND status IN ('Draft', 'Published')
    `,
    [storeId, categoryId],
  );

  const assignedProducts = assignedProductsResult.rows[0].total;

  if (assignedProducts > 0) {
    return res.status(409).json({
      success: false,
      message: `This category cannot be deactivated because ${assignedProducts} active product(s) are assigned to it. Reassign or archive those products first.`,
    });
  }
}


    const categoryName = name.trim();

    // Prevent duplicate names, excluding the category being edited.
    const duplicateResult = await pool.query(
      `
      SELECT category_id
      FROM categories
      WHERE store_id = $1
        AND LOWER(name) = LOWER($2)
        AND category_id <> $3
      LIMIT 1
      `,
      [storeId, categoryName, categoryId],
    );

    if (duplicateResult.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Another category with this name already exists.",
      });
    }

    const slug = await generateUniqueCategorySlug(categoryName, categoryId);

    if (!slug) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid category name.",
      });
    }

    const result = await pool.query(
      `
      UPDATE public.categories
      SET
        name = $1,
        slug = $2,
        description = $3,
        is_active = $4,
        updated_at = NOW()
      WHERE category_id = $5
        AND store_id = $6
      RETURNING *
      `,
      [
        categoryName,
        slug,
        description.trim() || null,
        is_active === true || is_active === "true",
        categoryId,
        storeId,
      ],
    );

    return res.status(200).json({
      success: true,
      message: "Category updated successfully.",
      category: result.rows[0],
    });
  } catch (error) {
    console.error("Update Category Error:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "This category already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to update category.",
    });
  }
};

// ==================================================
// DELETE CATEGORY
// ==================================================
export const deleteCategory = async (req, res) => {
  try {
    const { storeId, categoryId } = req.params;
    const userId = req.user.user_id;

    const storeExists = await verifyStoreOwnership(storeId, userId);

    if (!storeExists) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this store.",
      });
    }

    // Prevent deletion when products are assigned to this category.
    const assignedProductsResult = await pool.query(
      `
      SELECT COUNT(*)::INTEGER AS total
      FROM public.products
      WHERE store_id = $1
        AND category_id = $2
      `,
      [storeId, categoryId],
    );

    const assignedProducts = assignedProductsResult.rows[0]?.total || 0;

    if (assignedProducts > 0) {
      return res.status(409).json({
        success: false,
        message: `This category cannot be deleted because ${assignedProducts} product(s) are assigned to it. Reassign or remove those products first.`,
      });
    }

    const result = await pool.query(
      `
      DELETE FROM public.categories
      WHERE category_id = $1
        AND store_id = $2
      RETURNING category_id
      `,
      [categoryId, storeId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Category not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Category deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Category Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete category.",
    });
  }
};

// ==================================================
// 3. GET SINGLE PRODUCT
// ==================================================
export const getProduct = async (req, res) => {
  try {
    const { storeId, productId } = req.params;
    const userId = req.user.user_id;

    const storeExists = await verifyStoreOwnership(storeId, userId);

    if (!storeExists) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this store.",
      });
    }

    const subscription = await ensureUserSubscription(userId);
    const maxAllowedImages = Number(subscription.maxImagesPerProduct || 1);

    const result = await pool.query(
      `
      SELECT
        p.*,
        c.name AS category_name
      FROM products p
      LEFT JOIN categories c
        ON c.category_id = p.category_id
       AND c.store_id = p.store_id
      WHERE p.product_id = $1
        AND p.store_id = $2
      LIMIT 1
      `,
      [productId, storeId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    const product = result.rows[0];

    const images = await getProductImages(productId);

    return res.status(200).json({
      success: true,
      product: {
        ...product,
        images,
      },
    });
  } catch (error) {
    console.error("Get Product Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve product.",
    });
  }
};

// ==================================================
// 4. UPDATE PRODUCT
// ==================================================
export const updateProduct = async (req, res) => {
  try {
    const { storeId, productId } = req.params;
    const userId = req.user.user_id;

    const { name, description, category_id, sku, price, original_price, is_available, status } =
      req.body;

    const storeExists = await verifyStoreOwnership(storeId, userId);

    if (!storeExists) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this store.",
      });
    }

    const subscription = await ensureUserSubscription(userId);

    const existingResult = await pool.query(
      `
      SELECT *
      FROM products
      WHERE product_id = $1
        AND store_id = $2
      LIMIT 1
      `,
      [productId, storeId],
    );

    if (existingResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    const existing = existingResult.rows[0];

    if (category_id !== undefined) {
      const categoryExists = await verifyCategory(category_id, storeId);

      if (!categoryExists) {
        return res.status(400).json({
          success: false,
          message: "Invalid category selected.",
        });
      }
    }

    const updatedName = name !== undefined ? name.trim() : existing.name;

    if (!updatedName) {
      return res.status(400).json({
        success: false,
        message: "Product name is required.",
      });
    }

    const updatedPrice =
      price !== undefined ? Number(price) : Number(existing.price);

    if (!Number.isFinite(updatedPrice) || updatedPrice < 0) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid product price.",
      });
    }

    let updatedOriginalPrice = existing.original_price ?? null;
    if (original_price !== undefined) {
      if (original_price === null || String(original_price).trim() === "") {
        updatedOriginalPrice = null;
      } else {
        const parsedOrig = Number(original_price);
        if (!Number.isFinite(parsedOrig) || parsedOrig < 0) {
          return res.status(400).json({
            success: false,
            message: "Please enter a valid MRP / original price.",
          });
        }
        if (parsedOrig <= updatedPrice) {
          return res.status(400).json({
            success: false,
            message: "Original price (MRP) must be greater than selling price.",
          });
        }
        updatedOriginalPrice = parsedOrig;
      }
    }

    await ensureOriginalPriceColumn();

    const updatedStatus = status !== undefined ? status : existing.status;

    if (!["Draft", "Published", "Archived"].includes(updatedStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product status.",
      });
    }

    if (updatedStatus === "Published") {
      const imageCountRes = await pool.query(
        `SELECT COUNT(*)::INTEGER AS total
         FROM product_images
         WHERE product_id = $1 AND store_id = $2`,
        [productId, storeId],
      );
      if ((imageCountRes.rows[0]?.total || 0) === 0) {
        return res.status(400).json({
          success: false,
          message: "Please upload at least one product image before publishing.",
        });
      }
    }

    let result;
    if (updatedStatus === "Published" && existing.status !== "Published") {
      const txClient = await pool.connect();
      try {
        await txClient.query("BEGIN");
        await txClient.query(
          `SELECT user_id FROM users WHERE user_id = $1 FOR UPDATE`,
          [userId],
        );
        const publishedCountRes = await txClient.query(
          `SELECT COUNT(*)::INTEGER AS total
           FROM products p
           INNER JOIN stores s ON s.store_id = p.store_id
           WHERE s.owner_user_id = $1
             AND p.status = 'Published'`,
          [userId],
        );
        const publishedCount = publishedCountRes.rows[0]?.total || 0;
        if (publishedCount >= subscription.effectiveProductLimit) {
          await txClient.query("ROLLBACK");
          return res.status(403).json({
            success: false,
            message: `You can only have up to ${subscription.effectiveProductLimit} published products on your current plan. Upgrade in Subscriptions to publish more.`,
          });
        }

        result = await txClient.query(
          `
          UPDATE products
          SET
            name = $1,
            description = $2,
            category_id = $3,
            sku = $4,
            price = $5,
            original_price = $6,
            is_available = $7,
            status = $8,
            updated_at = NOW()
          WHERE product_id = $9
            AND store_id = $10
          RETURNING *
          `,
          [
            updatedName,
            description !== undefined ? description : existing.description,
            category_id !== undefined ? category_id || null : existing.category_id,
            sku !== undefined ? sku.trim() || null : existing.sku,
            updatedPrice,
            updatedOriginalPrice,
            is_available !== undefined
              ? is_available === true || is_available === "true"
              : existing.is_available,
            updatedStatus,
            productId,
            storeId,
          ],
        );
        await txClient.query("COMMIT");
      } catch (txErr) {
        await txClient.query("ROLLBACK").catch(() => {});
        throw txErr;
      } finally {
        txClient.release();
      }
    } else {
      result = await pool.query(
        `
        UPDATE products
        SET
          name = $1,
          description = $2,
          category_id = $3,
          sku = $4,
          price = $5,
          original_price = $6,
          is_available = $7,
          status = $8,
          updated_at = NOW()
        WHERE product_id = $9
          AND store_id = $10
        RETURNING *
        `,
        [
          updatedName,
          description !== undefined ? description : existing.description,
          category_id !== undefined ? category_id || null : existing.category_id,
          sku !== undefined ? sku.trim() || null : existing.sku,
          updatedPrice,
          updatedOriginalPrice,
          is_available !== undefined
            ? is_available === true || is_available === "true"
            : existing.is_available,
          updatedStatus,
          productId,
          storeId,
        ],
      );
    }

    const images = await getProductImages(productId);

    return res.status(200).json({
      success: true,
      message: "Product updated successfully.",
      product: {
        ...result.rows[0],
        images,
      },
    });
  } catch (error) {
    console.error("Update Product Error:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "This SKU already exists in your store.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to update product.",
    });
  }
};

// ==================================================
// 5. DELETE PRODUCT
// ==================================================
export const deleteProduct = async (req, res) => {
  const client = await pool.connect();

  try {
    const { storeId, productId } = req.params;
    const userId = req.user.user_id;

    const storeExists = await verifyStoreOwnership(storeId, userId);

    if (!storeExists) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this store.",
      });
    }

    const subscription = await ensureUserSubscription(userId);
    const maxAllowedImages = Number(subscription.maxImagesPerProduct || 1);

    await client.query("BEGIN");

    const imageResult = await client.query(
      `
      SELECT bucket_name, storage_path
      FROM product_images
      WHERE product_id = $1
        AND store_id = $2
      `,
      [productId, storeId],
    );

    const deleteResult = await client.query(
      `
      DELETE FROM products
      WHERE product_id = $1
        AND store_id = $2
      RETURNING product_id
      `,
      [productId, storeId],
    );

    if (deleteResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    // product_images rows are removed through ON DELETE CASCADE.
    await client.query("COMMIT");

    // Remove corresponding files from Storage.
    for (const image of imageResult.rows) {
      const { error } = await supabase.storage
        .from(image.bucket_name)
        .remove([image.storage_path]);

      if (error) {
        console.error("Product image cleanup error:", error.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: "Product deleted successfully.",
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Delete Product Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete product.",
    });
  } finally {
    client.release();
  }
};

// ==================================================
// 6. ADD IMAGES TO AN EXISTING PRODUCT
// ==================================================
export const addProductImages = async (req, res) => {
  const client = await pool.connect();
  const uploadedImages = [];

  try {
    const { storeId, productId } = req.params;
    const userId = req.user.user_id;
    const files = req.files || [];

    if (files.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please select at least one image.",
      });
    }

    const storeExists = await verifyStoreOwnership(storeId, userId);

    if (!storeExists) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this store.",
      });
    }

    const subscription = await ensureUserSubscription(userId);
    const maxAllowedImages = Number(subscription.maxImagesPerProduct || 1);

    const productResult = await pool.query(
      `
      SELECT product_id
      FROM products
      WHERE product_id = $1
        AND store_id = $2
      LIMIT 1
      `,
      [productId, storeId],
    );

    if (productResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    const countResult = await pool.query(
      `
      SELECT COUNT(*)::INTEGER AS total
      FROM product_images
      WHERE product_id = $1
      `,
      [productId],
    );

    const existingImageCount = countResult.rows[0].total;

    if (existingImageCount + files.length > maxAllowedImages) {
      return res.status(403).json({
        success: false,
        message: `You can upload up to ${maxAllowedImages} image${maxAllowedImages === 1 ? "" : "s"} per product on your current plan. Upgrade in Subscriptions to upload up to 3 images per product.`,
      });
    }

    const images = await uploadImagesToStorage(files, storeId, productId, userId);

    uploadedImages.push(...images);

    await client.query("BEGIN");

    await client.query(
      `SELECT product_id FROM products WHERE product_id = $1 AND store_id = $2 FOR UPDATE`,
      [productId, storeId],
    );

    const lockedCountResult = await client.query(
      `SELECT COUNT(*)::INTEGER AS total FROM product_images WHERE product_id = $1`,
      [productId],
    );
    const lockedImageCount = lockedCountResult.rows[0].total;

    if (lockedImageCount + files.length > maxAllowedImages) {
      const limitErr = new Error(
        `You can upload up to ${maxAllowedImages} image${maxAllowedImages === 1 ? "" : "s"} per product on your current plan. Upgrade in Subscriptions to upload up to 3 images per product.`,
      );
      limitErr.statusCode = 403;
      throw limitErr;
    }

    await saveImageMetadata(
      client,
      images,
      storeId,
      productId,
      lockedImageCount,
    );

    await client.query("COMMIT");

    const allImages = await getProductImages(productId);

    return res.status(201).json({
      success: true,
      message: "Product images uploaded successfully.",
      images: allImages,
    });
  } catch (error) {
    await client.query("ROLLBACK");

    if (uploadedImages.length > 0) {
      await supabase.storage
        .from(BUCKET_NAME)
        .remove(uploadedImages.map((image) => image.storage_path));
    }

    console.error("Add Product Images Error:", error);

    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to upload product images.",
    });
  } finally {
    client.release();
  }
};

// ==================================================
// 7. DELETE ONE PRODUCT IMAGE
// ==================================================
export const deleteProductImage = async (req, res) => {
  const client = await pool.connect();

  try {
    const { storeId, productId, imageId } = req.params;
    const userId = req.user.user_id;

    const storeExists = await verifyStoreOwnership(storeId, userId);

    if (!storeExists) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this store.",
      });
    }

    await client.query("BEGIN");

    await client.query(
      `SELECT product_id FROM products WHERE product_id = $1 AND store_id = $2 FOR UPDATE`,
      [productId, storeId],
    );

    const imageResult = await client.query(
      `
      SELECT *
      FROM product_images
      WHERE image_id = $1
        AND product_id = $2
        AND store_id = $3
      LIMIT 1
      `,
      [imageId, productId, storeId],
    );

    if (imageResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Product image not found.",
      });
    }

    const image = imageResult.rows[0];

    await client.query(
      `
      DELETE FROM product_images
      WHERE image_id = $1
        AND product_id = $2
        AND store_id = $3
      `,
      [imageId, productId, storeId],
    );

    // If the deleted image was primary, promote the next image.
    if (image.is_primary) {
      const nextImage = await client.query(
        `
        SELECT image_id
        FROM product_images
        WHERE product_id = $1
          AND store_id = $2
        ORDER BY display_order ASC, created_at ASC
        LIMIT 1
        `,
        [productId, storeId],
      );

      if (nextImage.rows.length > 0) {
        await client.query(
          `
          UPDATE product_images
          SET is_primary = TRUE
          WHERE image_id = $1
          `,
          [nextImage.rows[0].image_id],
        );
      }
    }

    // Normalize display_order after deletion
    await client.query(
      `
      WITH ordered_images AS (
        SELECT
          image_id,
          ROW_NUMBER() OVER (
            ORDER BY display_order ASC, created_at ASC
          ) - 1 AS new_display_order
        FROM product_images
        WHERE product_id = $1
          AND store_id = $2
      )
      UPDATE product_images AS pi
      SET display_order = oi.new_display_order
      FROM ordered_images AS oi
      WHERE pi.image_id = oi.image_id
      `,
      [productId, storeId],
    );

    const remainingCheck = await client.query(
      `SELECT COUNT(*)::INTEGER AS total
       FROM product_images
       WHERE product_id = $1 AND store_id = $2`,
      [productId, storeId],
    );
    let movedToDraft = false;
    if ((remainingCheck.rows[0]?.total || 0) === 0) {
      const draftRes = await client.query(
        `UPDATE products
         SET status = 'Draft', updated_at = NOW()
         WHERE product_id = $1 AND store_id = $2 AND status = 'Published'
         RETURNING product_id`,
        [productId, storeId],
      );
      movedToDraft = draftRes.rows.length > 0;
    }

    await client.query("COMMIT");

    // Delete from Supabase Storage after DB transaction succeeds
    const { error: storageError } = await supabase.storage
      .from(image.bucket_name)
      .remove([image.storage_path]);

    if (storageError) {
      console.error(
        "Delete Product Image Storage Error:",
        storageError.message,
      );
    }

    const remainingImages = await getProductImages(productId);

    return res.status(200).json({
      success: true,
      movedToDraft,
      message: movedToDraft
        ? "Product image deleted. Product moved to Draft because it has no images."
        : "Product image deleted successfully.",
      images: remainingImages,
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Delete Product Image Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete product image.",
    });
  } finally {
    client.release();
  }
};

// ==================================================
// 8. SET PRIMARY PRODUCT IMAGE
// ==================================================
export const setPrimaryProductImage = async (req, res) => {
  const client = await pool.connect();

  try {
    const { storeId, productId, imageId } = req.params;
    const userId = req.user.user_id;

    const storeExists = await verifyStoreOwnership(storeId, userId);

    if (!storeExists) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this store.",
      });
    }

    const subscription = await ensureUserSubscription(userId);
    const maxAllowedImages = Number(subscription.maxImagesPerProduct || 1);

    const imageResult = await client.query(
      `
      SELECT image_id
      FROM product_images
      WHERE image_id = $1
        AND product_id = $2
        AND store_id = $3
      LIMIT 1
      `,
      [imageId, productId, storeId],
    );

    if (imageResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Product image not found.",
      });
    }

    await client.query("BEGIN");

    await client.query(
      `
      UPDATE product_images
      SET is_primary = FALSE
      WHERE product_id = $1
        AND store_id = $2
      `,
      [productId, storeId],
    );

    await client.query(
      `
      UPDATE product_images
      SET is_primary = TRUE
      WHERE image_id = $1
        AND product_id = $2
        AND store_id = $3
      `,
      [imageId, productId, storeId],
    );

    await client.query("COMMIT");

    const images = await getProductImages(productId);

    return res.status(200).json({
      success: true,
      message: "Primary product image updated successfully.",
      images,
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Set Primary Image Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update primary image.",
    });
  } finally {
    client.release();
  }
};

// ==================================================
// 9. REORDER PRODUCT IMAGES
// ==================================================
export const reorderProductImages = async (req, res) => {
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    const { storeId, productId } = req.params;
    const userId = req.user.user_id;
    const { imageIds } = req.body;

    // Validate image order
    if (
      !Array.isArray(imageIds) ||
      imageIds.length < 1 ||
      imageIds.length > MAX_IMAGES_PER_PRODUCT ||
      new Set(imageIds).size !== imageIds.length
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid image order.",
      });
    }

    // Verify store ownership
    const storeExists = await verifyStoreOwnership(storeId, userId);

    if (!storeExists) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this store.",
      });
    }

    const subscription = await ensureUserSubscription(userId);
    const maxAllowedImages = Number(subscription.maxImagesPerProduct || 1);

    // Verify product exists and retrieve its images
    const imageResult = await client.query(
      `
      SELECT image_id
      FROM product_images
      WHERE product_id = $1
        AND store_id = $2
      `,
      [productId, storeId],
    );

    const existingImageIds = imageResult.rows.map((image) => image.image_id);

    // The submitted order must contain every existing image exactly once
    if (
      existingImageIds.length !== imageIds.length ||
      !imageIds.every((id) => existingImageIds.includes(id))
    ) {
      return res.status(400).json({
        success: false,
        message: "Image order does not match this product's images.",
      });
    }

    await client.query("BEGIN");
    transactionStarted = true;

    // STEP 1: Get the current maximum image order
    const maxOrderResult = await client.query(
      `
  SELECT COALESCE(MAX(display_order), -1)::INTEGER AS max_order
  FROM product_images
  WHERE product_id = $1
    AND store_id = $2
  `,
      [productId, storeId],
    );

    const maxOrder = maxOrderResult.rows[0].max_order;

    // STEP 2: Move all existing positions to temporary positions
    // This prevents conflicts with unique display_order constraints.
    const temporaryOffset = maxOrder + imageIds.length + 1;

    await client.query(
      `
  UPDATE product_images
  SET
    display_order = display_order + $1,
    is_primary = FALSE
  WHERE product_id = $2
    AND store_id = $3
  `,
      [temporaryOffset, productId, storeId],
    );

    // STEP 3: Apply the requested image order
    // Position 0 becomes the primary image.
    for (let index = 0; index < imageIds.length; index++) {
      await client.query(
        `
    UPDATE product_images
    SET
      display_order = $1,
      is_primary = $2
    WHERE image_id = $3
      AND product_id = $4
      AND store_id = $5
    `,
        [index, index === 0, imageIds[index], productId, storeId],
      );
    }

    await client.query("COMMIT");
    transactionStarted = false;

    const images = await getProductImages(productId);

    return res.status(200).json({
      success: true,
      message: "Product image order updated successfully.",
      images,
    });
  } catch (error) {
    if (transactionStarted) {
      await client.query("ROLLBACK");
    }

    console.error("Reorder Product Images Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to reorder product images.",
    });
  } finally {
    client.release();
  }
};
