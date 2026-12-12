import express from "express";

import customerAuthMiddleware from "../middleware/customerAuthMiddleware.js";

import {
  placeOrder,
  getCustomerOrders,
  getCustomerOrder,
  confirmWhatsAppNotification,
} from "../controllers/orderController.js";

const router = express.Router();

// Every customer order endpoint requires customer authentication.
router.use(customerAuthMiddleware);

// Place a new order for a particular store.
router.post("/:storeId", placeOrder);

// Get all orders belonging to the logged-in customer.
router.get("/", getCustomerOrders);

// Get one order belonging to the logged-in customer.
router.get("/:orderId", getCustomerOrder);

router.patch(
  "/:orderId/whatsapp-confirmation",
  customerAuthMiddleware,
  confirmWhatsAppNotification
);

export default router;
