import express from "express";

import {
  registerUser,
  loginUser,
  requestPasswordReset,
  resetPassword,
} from "../controllers/authController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Register
router.post("/register", registerUser);

// Login
router.post("/login", loginUser);

// Store Owner Forgot Password
router.post("/forgot-password", requestPasswordReset);

// Store Owner Reset Password
router.post("/reset-password", resetPassword);

export default router;
