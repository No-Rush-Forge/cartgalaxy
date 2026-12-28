import express from "express";

import * as storeController from "../controllers/storeController.js";
import { getStoreOwnerAnalytics } from "../controllers/analyticsController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import { validateUuidParam } from "../middleware/validateParams.js";

const router = express.Router();

router.param("storeId", validateUuidParam("storeId"));
router.param("productId", validateUuidParam("productId"));

router.get(
  "/slug-availability",
  authMiddleware,
  storeController.checkStoreSlugAvailability,
);

// ==========================================
// STORE MANAGEMENT - AUTHENTICATED OWNER
// ==========================================

router.get("/my-stores", authMiddleware, storeController.getMyStores);

router.get("/analytics", authMiddleware, getStoreOwnerAnalytics);

router.get(
  "/:storeId/settings",
  authMiddleware,
  storeController.getStoreSettings,
);

router.put(
  "/:storeId/settings",
  authMiddleware,
  storeController.updateStoreSettings,
);

router.post("/", authMiddleware, storeController.createStore);

router.put("/:storeId", authMiddleware, storeController.updateStore);

router.delete("/:storeId", authMiddleware, storeController.deleteStore);

// Combined public storefront (store + products + categories)
router.get("/:businessName/storefront", storeController.getPublicStorefront);

// Store
router.get("/:businessName", storeController.getStore);

// Public store products
router.get("/:businessName/products", storeController.getStoreProducts);

// Product
router.get(
  "/:businessName/products/:productId",
  storeController.getStoreProduct,
);

export default router;
