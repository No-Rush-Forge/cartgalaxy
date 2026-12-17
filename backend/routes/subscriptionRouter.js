import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  claimFreePlan,
  getMySubscription,
  getPublicSubscriptionPlans,
  startSubscriptionPayment,
  submitSubscriptionUtr,
} from "../controllers/subscriptionController.js";

const router = express.Router();

router.get("/plans", getPublicSubscriptionPlans);
router.get("/me", authMiddleware, getMySubscription);
router.post("/claim-free-trial", authMiddleware, claimFreePlan);
router.post("/initiate", authMiddleware, startSubscriptionPayment);
router.post("/submit-utr", authMiddleware, submitSubscriptionUtr);

export default router;
