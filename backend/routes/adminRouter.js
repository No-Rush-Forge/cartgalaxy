import express from "express";

import authMiddleware from "../middleware/authMiddleware.js";
import adminMiddleware from "../middleware/adminMiddleware.js";

import {
  getAdminUsers,
  updateUserRole,
  updateUserStatus,
  getAdminStores,
  updateStoreStatus,
  getAdminActivity,
  getAdminSettings,
  updateAdminSettings,
  getAdminOverview,
  getAdminSubscriptions,
  approveAdminSubscription,
  rejectAdminSubscription,
  getExpiringSubscriptions,
  markExpiryReminderSent,
  getAdminSubscriptionPlans,
  createAdminSubscriptionPlan,
  updateAdminSubscriptionPlan,
  deleteAdminSubscriptionPlan,
  getModerationImages,
  approveModerationImage,
  removeModerationImage,
  rescanPendingModerationImages,
} from "../controllers/adminController.js";
import { getAdminAnalytics } from "../controllers/analyticsController.js";
import {
  validateIntParam,
  validateUuidParam,
} from "../middleware/validateParams.js";

const router = express.Router();

router.param("userId", validateUuidParam("userId"));
router.param("storeId", validateUuidParam("storeId"));
router.param("requestId", validateIntParam("requestId"));
router.param("logId", validateIntParam("logId"));

// Admin Overview
router.get("/overview", authMiddleware, adminMiddleware, getAdminOverview);

// Admin Analytics
router.get("/analytics", authMiddleware, adminMiddleware, getAdminAnalytics);

// Test Admin Route
router.get("/users", authMiddleware, adminMiddleware, getAdminUsers);

router.patch(
  "/users/:userId/role",
  authMiddleware,
  adminMiddleware,
  updateUserRole,
);

router.patch(
  "/users/:userId/status",
  authMiddleware,
  adminMiddleware,
  updateUserStatus,
);

// Admin Stores
router.get("/stores", authMiddleware, adminMiddleware, getAdminStores);

router.patch(
  "/stores/:storeId/status",
  authMiddleware,
  adminMiddleware,
  updateStoreStatus,
);

// Admin Activity
router.get("/activity", authMiddleware, adminMiddleware, getAdminActivity);

// Admin Platform Settings
router.get("/settings", authMiddleware, adminMiddleware, getAdminSettings);
router.put("/settings", authMiddleware, adminMiddleware, updateAdminSettings);

// Admin Subscriptions
router.get("/subscriptions", authMiddleware, adminMiddleware, getAdminSubscriptions);
router.get("/subscriptions/expiring", authMiddleware, adminMiddleware, getExpiringSubscriptions);
router.post("/subscriptions/expiring/:userId/mark-sent", authMiddleware, adminMiddleware, markExpiryReminderSent);
router.post("/subscriptions/:requestId/approve", authMiddleware, adminMiddleware, approveAdminSubscription);
router.post("/subscriptions/:requestId/reject", authMiddleware, adminMiddleware, rejectAdminSubscription);

// Admin Subscription Plans CRUD
router.get("/subscription-plans", authMiddleware, adminMiddleware, getAdminSubscriptionPlans);
router.post("/subscription-plans", authMiddleware, adminMiddleware, createAdminSubscriptionPlan);
router.put("/subscription-plans/:planId", authMiddleware, adminMiddleware, updateAdminSubscriptionPlan);
router.delete("/subscription-plans/:planId", authMiddleware, adminMiddleware, deleteAdminSubscriptionPlan);

// Image Moderation Review Queue
router.get(
  "/moderation/images",
  authMiddleware,
  adminMiddleware,
  getModerationImages,
);

router.post(
  "/moderation/images/:logId/approve",
  authMiddleware,
  adminMiddleware,
  approveModerationImage,
);

router.post(
  "/moderation/images/:logId/remove",
  authMiddleware,
  adminMiddleware,
  removeModerationImage,
);

router.post(
  "/moderation/rescan",
  authMiddleware,
  adminMiddleware,
  rescanPendingModerationImages,
);

export default router;
