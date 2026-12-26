import express from "express";

import {
  sendCustomerRegisterOtp,
  registerCustomer,
  loginCustomer,
  requestCustomerPasswordResetOtp,
  verifyCustomerPasswordResetOtp,
  resetCustomerPassword,
  updateCustomerDeliveryAddress,
  refreshCustomerToken,
  logoutCustomer,
} from "../controllers/customerAuthController.js";

import customerAuthMiddleware from "../middleware/customerAuthMiddleware.js";
import {
  loginRateLimiter,
  registerRateLimiter,
  otpAndResetRateLimiter,
} from "../middleware/rateLimitMiddleware.js";

const router = express.Router();

// Customer registration OTP
router.post("/send-register-otp", otpAndResetRateLimiter, sendCustomerRegisterOtp);

// Customer registration
router.post("/register", registerRateLimiter, registerCustomer);

// Customer login
router.post("/login", loginRateLimiter, loginCustomer);

// Customer forgot password - request OTP
router.post("/forgot-password", otpAndResetRateLimiter, requestCustomerPasswordResetOtp);

// Customer forgot password - verify OTP
router.post("/verify-reset-otp", otpAndResetRateLimiter, verifyCustomerPasswordResetOtp);

// Customer forgot password - reset password
router.post("/reset-password", otpAndResetRateLimiter, resetCustomerPassword);

// Update customer's saved delivery address
router.put("/address", customerAuthMiddleware, updateCustomerDeliveryAddress);

// Get currently authenticated customer
router.get("/me", customerAuthMiddleware, (req, res) => {
  return res.status(200).json({
    success: true,
    customer: req.customer,
  });
});

// Refresh customer access token
router.post("/refresh", refreshCustomerToken);

// Logout customer (revoke refresh token)
router.post("/logout", logoutCustomer);

export default router;
