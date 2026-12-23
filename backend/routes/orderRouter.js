import express from "express";
import { body } from "express-validator";

import * as orderController from "../controllers/orderController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import validate from "../middleware/validate.js";

const router = express.Router();

// Dashboard Statistics
router.get("/stats", authMiddleware, orderController.getDashboardStats);

// List All Orders
router.get("/", authMiddleware, orderController.listOrders);

// List Customers
router.get(
  "/customers",
  authMiddleware,
  orderController.listCustomers
);

// Get Customer Details and Order History
router.get(
  "/customers/:customerId",
  authMiddleware,
  orderController.getCustomerDetails
);

// Get Single Order
router.get("/:id", authMiddleware, orderController.getOrder);

// Update Order Status
router.put(
  "/:id/status",
  authMiddleware,
  [
    body("status")
      .isIn(["pending", "confirmed", "delivered", "cancelled"])
      .withMessage("Invalid order status"),
  ],
  validate,
  orderController.updateOrderStatus,
);

// Update Order Payment Status
router.put(
  "/:id/payment-status",
  authMiddleware,
  [
    body("paymentStatus")
      .isIn(["pending", "paid", "failed", "refunded"])
      .withMessage("Invalid payment status"),
  ],
  validate,
  orderController.updateOrderPaymentStatus,
);

export default router;
