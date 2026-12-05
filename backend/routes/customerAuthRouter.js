
import express from "express";

import {
  registerCustomer,
  loginCustomer,
} from "../controllers/customerAuthController.js";

import customerAuthMiddleware from "../middleware/customerAuthMiddleware.js";

const router = express.Router();

// Customer registration
router.post("/register", registerCustomer);

// Customer login
router.post("/login", loginCustomer);

// Verify customer session
router.get("/me", customerAuthMiddleware, (req, res) => {
  return res.status(200).json({
    success: true,
    customer: req.customer,
  });
});

export default router;
