import express from "express";

import {
  sendRegisterOtp,
  registerUser,
  loginUser,
  requestPasswordReset,
  resetPassword,
  refreshUserToken,
  logoutUser,
} from "../controllers/authController.js";

import {
  loginRateLimiter,
  registerRateLimiter,
  otpAndResetRateLimiter,
} from "../middleware/rateLimitMiddleware.js";

const router = express.Router();

// Send registration OTP
router.post("/send-register-otp", otpAndResetRateLimiter, sendRegisterOtp);

// Register
router.post("/register", registerRateLimiter, registerUser);

// Login
router.post("/login", loginRateLimiter, loginUser);

// Store Owner Forgot Password
router.post("/forgot-password", otpAndResetRateLimiter, requestPasswordReset);

// Store Owner Reset Password
router.post("/reset-password", otpAndResetRateLimiter, resetPassword);

// Refresh access token
router.post("/refresh", refreshUserToken);

// Logout (revoke refresh token)
router.post("/logout", logoutUser);

export default router;
