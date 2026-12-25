import express from "express";

import * as productController from "../controllers/productController.js";

import authMiddleware from "../middleware/authMiddleware.js";

import productImageUpload from "../middleware/productImageUploadMiddleware.js";
import { validateUuidParam } from "../middleware/validateParams.js";

const router = express.Router();

["storeId", "productId", "categoryId", "imageId"].forEach((param) =>
  router.param(param, validateUuidParam(param)),
);

// ==========================================
// 1. GET ALL PRODUCTS FOR A STORE
// ==========================================
router.get("/:storeId", authMiddleware, productController.getProducts);

// GET STORE CATEGORIES
router.get(
  "/:storeId/categories",
  authMiddleware,
  productController.getCategories,
);

// CATEGORY MANAGEMENT
router.get(
  "/:storeId/categories/manage",
  authMiddleware,
  productController.getManageCategories,
);

router.post(
  "/:storeId/categories",
  authMiddleware,
  productController.createCategory,
);

router.put(
  "/:storeId/categories/:categoryId",
  authMiddleware,
  productController.updateCategory,
);

router.delete(
  "/:storeId/categories/:categoryId",
  authMiddleware,
  productController.deleteCategory,
);

// ==========================================
// 2. CREATE PRODUCT WITH MAXIMUM 3 IMAGES
// ==========================================
router.post(
  "/:storeId",
  authMiddleware,
  productImageUpload.array("images", 3),
  productController.createProduct,
);

// ==========================================
// 3. GET SINGLE PRODUCT
// ==========================================
router.get(
  "/:storeId/:productId",
  authMiddleware,
  productController.getProduct,
);

// ==========================================
// 4. UPDATE PRODUCT
// ==========================================
router.put(
  "/:storeId/:productId",
  authMiddleware,
  productController.updateProduct,
);

// ==========================================
// 5. DELETE PRODUCT
// ==========================================
router.delete(
  "/:storeId/:productId",
  authMiddleware,
  productController.deleteProduct,
);

// ==========================================
// 6. ADD IMAGES TO EXISTING PRODUCT
// ==========================================
router.post(
  "/:storeId/:productId/images",
  authMiddleware,
  productImageUpload.array("images", 3),
  productController.addProductImages,
);

// ==========================================
// 7. DELETE PRODUCT IMAGE
// ==========================================
router.delete(
  "/:storeId/:productId/images/:imageId",
  authMiddleware,
  productController.deleteProductImage,
);

// ==========================================
// 8. SET PRIMARY PRODUCT IMAGE
// ==========================================
router.patch(
  "/:storeId/:productId/images/:imageId/primary",
  authMiddleware,
  productController.setPrimaryProductImage,
);

// ==========================================
// 9. REORDER PRODUCT IMAGES
// ==========================================
router.patch(
  "/:storeId/:productId/images/reorder",
  authMiddleware,
  productController.reorderProductImages,
);
export default router;
