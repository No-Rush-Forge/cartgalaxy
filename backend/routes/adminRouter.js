import express from "express";

import authMiddleware from "../middleware/authMiddleware.js";
import adminMiddleware from "../middleware/adminMiddleware.js";

import {
  getAdminUsers,
  updateUserRole,
  getModerationImages,
  approveModerationImage,
  removeModerationImage,
  rescanPendingModerationImages,
} from "../controllers/adminController.js";

const router = express.Router();

// Test Admin Route
router.get("/users", authMiddleware, adminMiddleware, getAdminUsers);

router.patch(
  "/users/:userId/role",
  authMiddleware,
  adminMiddleware,
  updateUserRole,
);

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
