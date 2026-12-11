import express from "express";
import customerAuthMiddleware from "../middleware/customerAuthMiddleware.js";

import {
  getCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
} from "../controllers/cartController.js";

const router = express.Router();

// All cart routes require customer authentication
router.use(customerAuthMiddleware);

router.get("/:storeId", getCart);

router.post("/:storeId/items", addCartItem);

router.patch("/:storeId/items/:productId", updateCartItem);

router.delete("/:storeId/items/:productId", removeCartItem);

export default router;
