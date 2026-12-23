import pool from "../config/db.js";
import { getPlatformSettings } from "../services/platformSettingsService.js";
import {
  claimFreeTrialPlan,
  ensureSubscriptionTables,
  ensureUserSubscription,
  getActiveSubscriptionPlans,
  initiatePlanPayment,
  submitPlanUtr,
} from "../services/subscriptionService.js";

export const getPublicSubscriptionPlans = async (req, res) => {
  try {
    const [plans, platform] = await Promise.all([
      getActiveSubscriptionPlans(),
      getPlatformSettings(),
    ]);
    return res.status(200).json({
      success: true,
      data: plans,
      platform: {
        supportEmail: platform.supportEmail,
        platformStatus: platform.platformStatus,
      },
    });
  } catch (error) {
    console.error("Get Public Subscription Plans Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load subscription plans.",
    });
  }
};

export const getMySubscription = async (req, res) => {
  try {
    await ensureSubscriptionTables();
    const userId = String(req.user.user_id);

    const [subscription, usageRes, requestsRes, plans] = await Promise.all([
      ensureUserSubscription(userId),
      pool.query(
        `SELECT
           (SELECT COUNT(*)::INTEGER
            FROM products p
            INNER JOIN stores s ON s.store_id = p.store_id
            WHERE s.owner_user_id = $1) AS total_products,
           (SELECT COUNT(*)::INTEGER
            FROM stores s
            WHERE s.owner_user_id = $1) AS total_stores,
           (SELECT COUNT(*)::INTEGER
            FROM customer_orders o
            INNER JOIN stores s ON s.store_id = o.store_id
            WHERE s.owner_user_id = $1
              AND o.created_at >= DATE_TRUNC('month', NOW())) AS monthly_orders`,
        [req.user.user_id]
      ),
      pool.query(
        `SELECT
           request_id,
           reference_code,
           plan_id,
           plan_name,
           amount_inr,
           product_limit,
           duration_days,
           utr_number,
           status,
           admin_note,
           created_at,
           reviewed_at
         FROM subscription_payment_requests
         WHERE user_id = $1
           AND status <> 'expired'
         ORDER BY created_at DESC
         LIMIT 20`,
        [userId]
      ),
      getActiveSubscriptionPlans(),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        subscription,
        usage: usageRes.rows[0] || {
          total_products: 0,
          total_stores: 0,
          monthly_orders: 0,
        },
        plans,
        requests: requestsRes.rows,
      },
    });
  } catch (error) {
    console.error("Get My Subscription Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load subscription details.",
    });
  }
};

export const claimFreePlan = async (req, res) => {
  try {
    const subscription = await claimFreeTrialPlan(req.user.user_id);
    return res.status(200).json({
      success: true,
      message: "Your 30-day Free Plan (50 products) is now active!",
      data: subscription,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    console.error("Claim Free Plan Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to claim free plan.",
    });
  }
};

export const startSubscriptionPayment = async (req, res) => {
  try {
    const { planId } = req.body || {};
    const paymentSession = await initiatePlanPayment(req.user.user_id, planId);

    return res.status(201).json({
      success: true,
      message: "Secure UPI payment session created.",
      data: paymentSession,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    console.error("Initiate Subscription Payment Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to start payment session.",
    });
  }
};

export const submitSubscriptionUtr = async (req, res) => {
  try {
    const { requestId, utrNumber, integrityHash } = req.body || {};
    const submitted = await submitPlanUtr(req.user.user_id, {
      requestId,
      utrNumber,
      integrityHash,
    });

    return res.status(200).json({
      success: true,
      message:
        "Payment reference submitted! Your plan will activate as soon as our team verifies the credit.",
      data: submitted,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    console.error("Submit Subscription UTR Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to submit payment reference.",
    });
  }
};
