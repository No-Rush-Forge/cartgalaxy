import express from "express";

import {
  getProfile,
  getMerchantBootstrap,
  updateProfile,
  sendPasswordChangeOtp,
  changePassword,
  uploadProfilePicture,
  removeProfilePicture,
  getUserPreferences,
  updateUserPreferences,
  deleteAccount,
  getPushVapidPublicKey,
  subscribePushNotifications,
  unsubscribePushNotifications,
} from "../controllers/userController.js";

import authMiddleware from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

const router = express.Router();

/*
========================================
GET PROFILE
GET /api/users/profile
========================================
*/
router.get("/profile", authMiddleware, getProfile);

// Combined merchant bootstrap (profile + preferences + stores + subscription)
router.get("/bootstrap", authMiddleware, getMerchantBootstrap);

/*
========================================
UPDATE PROFILE
PUT /api/users/profile
========================================
*/
router.put("/profile", authMiddleware, updateProfile);

/*
========================================
SEND PASSWORD CHANGE OTP
POST /api/users/password/send-otp
========================================
*/
router.post("/password/send-otp", authMiddleware, sendPasswordChangeOtp);

/*
========================================
CHANGE PASSWORD
PUT /api/users/password
========================================
*/
router.put("/password", authMiddleware, changePassword);

// Delete account
router.delete("/account", authMiddleware, deleteAccount);

// User preferences
router.get("/preferences", authMiddleware, getUserPreferences);
router.put("/preferences", authMiddleware, updateUserPreferences);

// Web Push Notifications
router.get("/push/vapid-public-key", authMiddleware, getPushVapidPublicKey);
router.post("/push/subscribe", authMiddleware, subscribePushNotifications);
router.delete("/push/subscribe", authMiddleware, unsubscribePushNotifications);

/*
========================================
UPLOAD PROFILE PICTURE
POST /api/users/profile-picture
========================================
*/
router.post(
  "/profile-picture",
  authMiddleware,
  upload.single("profile_picture"),
  uploadProfilePicture,
);

/*
========================================
REMOVE PROFILE PICTURE
DELETE /api/users/profile-picture
========================================
*/
router.delete("/profile-picture", authMiddleware, removeProfilePicture);

export default router;
