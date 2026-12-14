import express from "express";

import {
  sendCustomerRegisterOtp,
  registerCustomer,
  loginCustomer,
  requestCustomerPasswordResetOtp,
  verifyCustomerPasswordResetOtp,
  resetCustomerPassword,
  updateCustomerDeliveryAddress,
} from "../controllers/customerAuthController.js";

import customerAuthMiddleware from "../middleware/customerAuthMiddleware.js";

const router = express.Router();

// Customer registration OTP
router.post("/send-register-otp", sendCustomerRegisterOtp);

// Customer registration
router.post("/register", registerCustomer);

// Customer login
router.post("/login", loginCustomer);

// Customer forgot password - request OTP
router.post("/forgot-password", requestCustomerPasswordResetOtp);

// Customer forgot password - verify OTP
router.post("/verify-reset-otp", verifyCustomerPasswordResetOtp);

// Customer forgot password - reset password
router.post("/reset-password", resetCustomerPassword);

// Update customer's saved delivery address
router.put("/address", customerAuthMiddleware, updateCustomerDeliveryAddress);

// Get currently authenticated customer
router.get("/me", customerAuthMiddleware, (req, res) => {
  return res.status(200).json({
    success: true,
    customer: req.customer,
  });
});

export default router;
