import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import pool from "../config/db.js";
import supabase from "../config/supabase.js";

export const FREE_FOREVER_LIMIT = 10;
export const EXPIRED_IMAGE_GRACE_DAYS = 7;

export const DEFAULT_SUBSCRIPTION_PLANS = [
  {
    id: "free-forever",
    name: "Free Forever",
    amountInr: 0,
    durationDays: 36500,
    productLimit: 10,
    periodLabel: "/ forever",
    description: "Use CartGalaxy free forever with up to 10 products.",
    features: [
      "Up to 10 Products Forever",
      "1 Image per Product",
      "Custom Store Link & QR Code",
      "WhatsApp & CartGalaxy Orders",
      "Custom Theme & Brand Colors",
      "Zero Payment Gateway Fees",
    ],
    isFree: true,
    highlighted: false,
    isActive: true,
    sortOrder: 0,
  },
  {
    id: "free-trial",
    name: "First Month Free",
    amountInr: 0,
    durationDays: 30,
    productLimit: 50,
    periodLabel: "/ first 1 month",
    description: "Start free for your first 30 days with up to 50 products.",
    features: [
      "Everything in Free Forever, plus:",
      "Up to 50 Products (30 Days)",
      "Up to 3 Images per Product",
      "Orders & Customers CSV Export",
      "One-Click PDF Order Invoices",
      "Installable Mobile & Desktop App",
    ],
    isFree: true,
    highlighted: false,
    isActive: true,
    sortOrder: 1,
  },
  {
    id: "starter-monthly",
    name: "Starter Monthly",
    amountInr: 99,
    durationDays: 30,
    productLimit: 50,
    periodLabel: "/ month",
    description: "Continue after your free month with up to 50 products.",
    features: [
      "Everything in Free Forever, plus:",
      "Up to 50 Products (30 Days)",
      "Up to 3 Images per Product",
      "Store Analytics & Live Visitors",
      "Instant Push Order Alerts",
      "Orders & Customers CSV Export",
      "One-Click PDF Order Invoices",
      "Installable Mobile & Desktop App",
    ],
    isFree: false,
    highlighted: false,
    isActive: true,
    sortOrder: 2,
  },
  {
    id: "growth-monthly",
    name: "Growth Monthly",
    amountInr: 149,
    durationDays: 30,
    productLimit: 100,
    periodLabel: "/ month",
    description: "Scale up to 100 products for your growing store.",
    features: [
      "Everything in Free Forever, plus:",
      "Up to 100 Products (30 Days)",
      "Up to 3 Images per Product",
      "Store Analytics & Live Visitors",
      "Instant Push Order Alerts",
      "Orders & Customers CSV Export",
      "One-Click PDF Order Invoices",
      "Installable Mobile & Desktop App",
    ],
    isFree: false,
    highlighted: true,
    isActive: true,
    sortOrder: 3,
  },
  {
    id: "starter-3m",
    name: "Starter 3-Month Pack",
    amountInr: 269,
    durationDays: 90,
    productLimit: 50,
    periodLabel: "/ 3 months",
    description: "Full 3 months access for up to 50 products.",
    features: [
      "Everything in Free Forever, plus:",
      "Up to 50 Products (Full 3 Months)",
      "Up to 3 Images per Product",
      "Store Analytics & Live Visitors",
      "Instant Push Order Alerts",
      "Orders & Customers CSV Export",
      "One-Click PDF Order Invoices",
      "Installable Mobile & Desktop App",
    ],
    isFree: false,
    highlighted: false,
    isActive: true,
    sortOrder: 4,
  },
  {
    id: "growth-3m",
    name: "Growth 3-Month Pack",
    amountInr: 399,
    durationDays: 90,
    productLimit: 100,
    periodLabel: "/ 3 months",
    description: "Full 3 months access for up to 100 products.",
    features: [
      "Everything in Free Forever, plus:",
      "Up to 100 Products (Full 3 Months)",
      "Up to 3 Images per Product",
      "Store Analytics & Live Visitors",
      "Instant Push Order Alerts",
      "Orders & Customers CSV Export",
      "One-Click PDF Order Invoices",
      "Installable Mobile & Desktop App",
    ],
    isFree: false,
    highlighted: false,
    isActive: true,
    sortOrder: 5,
  },
];

export const SUBSCRIPTION_PLANS = Object.fromEntries(
  DEFAULT_SUBSCRIPTION_PLANS.map((plan) => [plan.id, plan])
);

let tablesInitialized = false;

export async function ensureSubscriptionTables() {
  if (tablesInitialized) return;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_subscriptions (
      subscription_id SERIAL PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE,
      plan_id VARCHAR(40) NOT NULL,
      plan_name VARCHAR(80) NOT NULL,
      amount_inr INTEGER NOT NULL DEFAULT 0,
      product_limit INTEGER NOT NULL DEFAULT 10,
      status VARCHAR(30) NOT NULL DEFAULT 'active',
      has_claimed_free_trial BOOLEAN NOT NULL DEFAULT FALSE,
      starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMPTZ,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE user_subscriptions
      ADD COLUMN IF NOT EXISTS has_claimed_free_trial BOOLEAN NOT NULL DEFAULT FALSE;

    ALTER TABLE user_subscriptions
      ALTER COLUMN expires_at DROP NOT NULL;

    CREATE TABLE IF NOT EXISTS subscription_payment_requests (
      request_id SERIAL PRIMARY KEY,
      reference_code VARCHAR(40) NOT NULL UNIQUE,
      user_id TEXT NOT NULL,
      plan_id VARCHAR(40) NOT NULL,
      plan_name VARCHAR(80) NOT NULL,
      amount_inr INTEGER NOT NULL,
      product_limit INTEGER NOT NULL,
      duration_days INTEGER NOT NULL,
      upi_id VARCHAR(120) NOT NULL,
      payee_name VARCHAR(120) NOT NULL,
      upi_uri TEXT NOT NULL,
      integrity_hash VARCHAR(128) NOT NULL,
      utr_number VARCHAR(40),
      status VARCHAR(30) NOT NULL DEFAULT 'awaiting_utr',
      admin_note TEXT,
      reviewed_by TEXT,
      reviewed_at TIMESTAMPTZ,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_sub_unique_active_utr
      ON subscription_payment_requests (UPPER(utr_number))
      WHERE utr_number IS NOT NULL AND status IN ('pending_verification', 'approved');

    CREATE INDEX IF NOT EXISTS idx_sub_req_user_status
      ON subscription_payment_requests (user_id, status, created_at DESC);

    CREATE TABLE IF NOT EXISTS subscription_plans (
      plan_id VARCHAR(40) PRIMARY KEY,
      name VARCHAR(80) NOT NULL,
      amount_inr INTEGER NOT NULL DEFAULT 0,
      duration_days INTEGER NOT NULL DEFAULT 30,
      product_limit INTEGER NOT NULL DEFAULT 50,
      period_label VARCHAR(60) NOT NULL DEFAULT '/ month',
      description TEXT NOT NULL DEFAULT '',
      features JSONB NOT NULL DEFAULT '[]'::jsonb,
      is_free BOOLEAN NOT NULL DEFAULT FALSE,
      highlighted BOOLEAN NOT NULL DEFAULT FALSE,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS subscription_expiry_reminders (
      reminder_id SERIAL PRIMARY KEY,
      user_id TEXT NOT NULL,
      subscription_expires_at TIMESTAMPTZ NOT NULL,
      milestone_days INTEGER NOT NULL,
      channel VARCHAR(30) NOT NULL DEFAULT 'whatsapp',
      sent_by TEXT,
      sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (user_id, subscription_expires_at, milestone_days)
    );

    CREATE TABLE IF NOT EXISTS claimed_free_trial_emails (
      email_hash VARCHAR(64) PRIMARY KEY,
      claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const freeForeverPlan = DEFAULT_SUBSCRIPTION_PLANS[0];
  await pool.query(
    `INSERT INTO subscription_plans (
       plan_id, name, amount_inr, duration_days, product_limit,
       period_label, description, features, is_free, highlighted,
       is_active, sort_order
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12)
     ON CONFLICT (plan_id) DO NOTHING`,
    [
      freeForeverPlan.id,
      freeForeverPlan.name,
      freeForeverPlan.amountInr,
      freeForeverPlan.durationDays,
      freeForeverPlan.productLimit,
      freeForeverPlan.periodLabel,
      freeForeverPlan.description,
      JSON.stringify(freeForeverPlan.features || []),
      true,
      false,
      true,
      freeForeverPlan.sortOrder,
    ]
  );

  const countRes = await pool.query(
    `SELECT COUNT(*)::INTEGER AS total FROM subscription_plans`
  );
  if ((countRes.rows[0]?.total || 0) <= 1) {
    for (const plan of DEFAULT_SUBSCRIPTION_PLANS) {
      await pool.query(
        `INSERT INTO subscription_plans (
           plan_id, name, amount_inr, duration_days, product_limit,
           period_label, description, features, is_free, highlighted,
           is_active, sort_order
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12)
         ON CONFLICT (plan_id) DO NOTHING`,
        [
          plan.id,
          plan.name,
          plan.amountInr,
          plan.durationDays,
          plan.productLimit,
          plan.periodLabel,
          plan.description,
          JSON.stringify(plan.features || []),
          Boolean(plan.isFree),
          Boolean(plan.highlighted),
          Boolean(plan.isActive),
          plan.sortOrder,
        ]
      );
    }
  }

  tablesInitialized = true;
}

function formatPlanRow(row) {
  let features = [];
  if (Array.isArray(row.features)) {
    features = row.features;
  } else if (typeof row.features === "string") {
    try {
      const parsed = JSON.parse(row.features);
      if (Array.isArray(parsed)) features = parsed;
    } catch {
      features = [];
    }
  }

  return {
    id: row.plan_id,
    name: row.name,
    amountInr: Number(row.amount_inr),
    durationDays: Number(row.duration_days),
    productLimit: Number(row.product_limit),
    periodLabel: row.period_label,
    description: row.description || "",
    features,
    isFree: Boolean(row.is_free),
    highlighted: Boolean(row.highlighted),
    isActive: Boolean(row.is_active),
    sortOrder: Number(row.sort_order ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getActiveSubscriptionPlans() {
  await ensureSubscriptionTables();
  const res = await pool.query(
    `SELECT *
     FROM subscription_plans
     WHERE is_active = TRUE
     ORDER BY sort_order ASC, amount_inr ASC, created_at ASC`
  );
  return res.rows.map(formatPlanRow);
}

export async function getAllSubscriptionPlans() {
  await ensureSubscriptionTables();
  const res = await pool.query(
    `SELECT *
     FROM subscription_plans
     ORDER BY sort_order ASC, amount_inr ASC, created_at ASC`
  );
  return res.rows.map(formatPlanRow);
}

function slugifyPlanId(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function normalizeFeatures(features) {
  if (Array.isArray(features)) {
    return features.map((f) => String(f).trim()).filter(Boolean);
  }
  if (typeof features === "string") {
    return features
      .split(/\r?\n|,/)
      .map((f) => f.trim())
      .filter(Boolean);
  }
  return [];
}

function parsePlanPayload(payload, { isCreate = false } = {}) {
  const name = String(payload?.name || "").trim();
  if (!name) {
    const err = new Error("Plan name is required.");
    err.statusCode = 400;
    throw err;
  }
  if (name.length > 80) {
    const err = new Error("Plan name must be 80 characters or fewer.");
    err.statusCode = 400;
    throw err;
  }

  const amountInr = Number(payload?.amountInr);
  if (!Number.isInteger(amountInr) || amountInr < 0) {
    const err = new Error("Amount (INR) must be a whole number of 0 or more.");
    err.statusCode = 400;
    throw err;
  }

  const durationDays = Number(payload?.durationDays);
  if (!Number.isInteger(durationDays) || durationDays < 1) {
    const err = new Error("Duration (days) must be at least 1.");
    err.statusCode = 400;
    throw err;
  }

  const productLimit = Number(payload?.productLimit);
  if (!Number.isInteger(productLimit) || productLimit < 1) {
    const err = new Error("Product limit must be at least 1.");
    err.statusCode = 400;
    throw err;
  }

  const periodLabel = String(payload?.periodLabel || "/ month").trim().slice(0, 60) || "/ month";
  const description = String(payload?.description || "").trim();
  const features = normalizeFeatures(payload?.features);
  const isFree =
    typeof payload?.isFree === "boolean" ? payload.isFree : amountInr === 0;
  const highlighted = Boolean(payload?.highlighted);
  const isActive =
    typeof payload?.isActive === "boolean" ? payload.isActive : true;
  const sortOrder = Number.isFinite(Number(payload?.sortOrder))
    ? Math.trunc(Number(payload.sortOrder))
    : 0;

  let planId;
  if (isCreate) {
    planId = slugifyPlanId(payload?.id || payload?.planId || name);
    if (!planId) {
      planId = `plan-${randomBytes(3).toString("hex")}`;
    }
  }

  return {
    planId,
    name,
    amountInr,
    durationDays,
    productLimit,
    periodLabel,
    description,
    features,
    isFree,
    highlighted,
    isActive,
    sortOrder,
  };
}

export async function createSubscriptionPlan(payload) {
  await ensureSubscriptionTables();
  const data = parsePlanPayload(payload, { isCreate: true });

  const existing = await pool.query(
    `SELECT plan_id FROM subscription_plans WHERE plan_id = $1 LIMIT 1`,
    [data.planId]
  );
  if (existing.rows.length > 0) {
    const err = new Error(
      `A plan with ID "${data.planId}" already exists. Please choose a different ID or name.`
    );
    err.statusCode = 409;
    throw err;
  }

  const inserted = await pool.query(
    `INSERT INTO subscription_plans (
       plan_id, name, amount_inr, duration_days, product_limit,
       period_label, description, features, is_free, highlighted,
       is_active, sort_order
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12)
     RETURNING *`,
    [
      data.planId,
      data.name,
      data.amountInr,
      data.durationDays,
      data.productLimit,
      data.periodLabel,
      data.description,
      JSON.stringify(data.features),
      data.isFree,
      data.highlighted,
      data.isActive,
      data.sortOrder,
    ]
  );

  return formatPlanRow(inserted.rows[0]);
}

export async function updateSubscriptionPlan(planId, payload) {
  await ensureSubscriptionTables();
  const cleanId = String(planId || "").trim();
  const existing = await pool.query(
    `SELECT * FROM subscription_plans WHERE plan_id = $1 LIMIT 1`,
    [cleanId]
  );
  if (existing.rows.length === 0) {
    const err = new Error("Subscription plan not found.");
    err.statusCode = 404;
    throw err;
  }

  const data = parsePlanPayload(payload, { isCreate: false });
  const updated = await pool.query(
    `UPDATE subscription_plans
     SET name = $1,
         amount_inr = $2,
         duration_days = $3,
         product_limit = $4,
         period_label = $5,
         description = $6,
         features = $7::jsonb,
         is_free = $8,
         highlighted = $9,
         is_active = $10,
         sort_order = $11,
         updated_at = NOW()
     WHERE plan_id = $12
     RETURNING *`,
    [
      data.name,
      data.amountInr,
      data.durationDays,
      data.productLimit,
      data.periodLabel,
      data.description,
      JSON.stringify(data.features),
      data.isFree,
      data.highlighted,
      data.isActive,
      data.sortOrder,
      cleanId,
    ]
  );

  return formatPlanRow(updated.rows[0]);
}

export async function deleteSubscriptionPlan(planId) {
  await ensureSubscriptionTables();
  const cleanId = String(planId || "").trim();
  if (cleanId === "free-trial" || cleanId === "free-forever") {
    const err = new Error(
      `The default ${cleanId} plan cannot be deleted. You can edit or deactivate it instead.`
    );
    err.statusCode = 400;
    throw err;
  }

  const deleted = await pool.query(
    `DELETE FROM subscription_plans WHERE plan_id = $1 RETURNING plan_id`,
    [cleanId]
  );
  if (deleted.rows.length === 0) {
    const err = new Error("Subscription plan not found.");
    err.statusCode = 404;
    throw err;
  }
  return { deletedId: deleted.rows[0].plan_id };
}

function getHmacSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not configured.");
  }
  return secret;
}

function signPaymentIntegrity({ userId, referenceCode, upiId, amountInr }) {
  const payload = `${userId}|${referenceCode}|${upiId}|${amountInr}`;
  return createHmac("sha256", getHmacSecret()).update(payload).digest("hex");
}

function verifyPaymentIntegrity(expectedHash, providedHash) {
  if (!expectedHash || !providedHash) return false;
  const a = Buffer.from(String(expectedHash), "utf8");
  const b = Buffer.from(String(providedHash), "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

async function enforceExpiredProductLimits(uid, sub) {
  // 1. Auto-unpublish any Published products beyond the first 10 (oldest kept published)
  await pool.query(
    `WITH kept_published AS (
       SELECT p.product_id
       FROM products p
       INNER JOIN stores s ON s.store_id = p.store_id
       WHERE s.owner_user_id::text = $1
         AND p.status = 'Published'
       ORDER BY p.created_at ASC
       LIMIT $2
     )
     UPDATE products p
     SET status = 'Draft',
         updated_at = NOW()
     FROM stores s
     WHERE s.store_id = p.store_id
       AND s.owner_user_id::text = $1
       AND p.status = 'Published'
       AND p.product_id NOT IN (SELECT product_id FROM kept_published)`,
    [uid, FREE_FOREVER_LIMIT]
  );

  // 2. If expired for >= 7 days, delete Supabase images for products beyond the first 10 created
  if (!sub.expires_at || sub.plan_id === "free-forever") {
    return;
  }

  const expiredMs = Date.now() - new Date(sub.expires_at).getTime();
  const graceMs = EXPIRED_IMAGE_GRACE_DAYS * 24 * 60 * 60 * 1000;
  if (expiredMs < graceMs) {
    return;
  }

  const excessImagesRes = await pool.query(
    `WITH first_ten_products AS (
       SELECT p.product_id
       FROM products p
       INNER JOIN stores s ON s.store_id = p.store_id
       WHERE s.owner_user_id::text = $1
       ORDER BY p.created_at ASC
       LIMIT $2
     )
     SELECT pi.image_id, pi.bucket_name, pi.storage_path
     FROM product_images pi
     INNER JOIN products p ON p.product_id = pi.product_id
     INNER JOIN stores s ON s.store_id = p.store_id
     WHERE s.owner_user_id::text = $1
       AND p.product_id NOT IN (SELECT product_id FROM first_ten_products)`,
    [uid, FREE_FOREVER_LIMIT]
  );

  if (excessImagesRes.rows.length === 0) {
    return;
  }

  const byBucket = new Map();
  for (const img of excessImagesRes.rows) {
    const bucket = img.bucket_name || "product-images";
    if (!byBucket.has(bucket)) byBucket.set(bucket, []);
    byBucket.get(bucket).push(img.storage_path);
  }

  for (const [bucket, paths] of byBucket.entries()) {
    const { error } = await supabase.storage.from(bucket).remove(paths);
    if (error) {
      console.error(
        `Expired subscription image cleanup error (${bucket}):`,
        error.message
      );
    }
  }

  const imageIds = excessImagesRes.rows.map((img) => img.image_id);
  await pool.query(
    `DELETE FROM product_images WHERE image_id = ANY($1::uuid[])`,
    [imageIds]
  );
}

function formatSubscriptionState(sub) {
  const isFreeForever = sub.plan_id === "free-forever";
  const expiresAtMs = sub.expires_at ? new Date(sub.expires_at).getTime() : null;
  const isExpired = !isFreeForever && expiresAtMs !== null && expiresAtMs <= Date.now();
  const isPaidPlan = !isFreeForever && !isExpired && Number(sub.amount_inr || 0) > 0;
  const maxImagesPerProduct = isFreeForever || isExpired ? 1 : 3;
  const hasAnalyticsAccess = isPaidPlan;
  const hasPushNotifications = isPaidPlan;
  const hasCsvExport = !isFreeForever && !isExpired;
  const hasInvoiceDownload = !isFreeForever && !isExpired;
  const hasAppInstall = !isFreeForever && !isExpired;
  const effectiveProductLimit =
    isFreeForever || isExpired
      ? FREE_FOREVER_LIMIT
      : Number(sub.product_limit || FREE_FOREVER_LIMIT);
  const daysSinceExpiry =
    isExpired && expiresAtMs !== null
      ? Math.max(0, Math.floor((Date.now() - expiresAtMs) / (24 * 60 * 60 * 1000)))
      : 0;
  const imageCleanupAt =
    isExpired && expiresAtMs !== null
      ? new Date(expiresAtMs + EXPIRED_IMAGE_GRACE_DAYS * 24 * 60 * 60 * 1000).toISOString()
      : null;

  return {
    ...sub,
    isFreeForever,
    isExpired,
    isPaidPlan,
    hasAnalyticsAccess,
    hasPushNotifications,
    hasCsvExport,
    hasInvoiceDownload,
    hasAppInstall,
    maxImagesPerProduct,
    effectiveProductLimit,
    hasClaimedFreeTrial: Boolean(sub.has_claimed_free_trial),
    daysSinceExpiry,
    imageCleanupAt,
    effectiveStatus: isExpired ? "Expired" : "Active",
  };
}

function hashEmailForTrial(email) {
  return createHash("sha256")
    .update(String(email || "").trim().toLowerCase())
    .digest("hex");
}

async function getUserEmailHash(uid) {
  const res = await pool.query(
    `SELECT email FROM public.users WHERE user_id::text = $1 LIMIT 1`,
    [uid]
  );
  const email = res.rows[0]?.email;
  if (!email || email.endsWith("@deleted.cartgalaxy.local")) return null;
  return hashEmailForTrial(email);
}

export async function ensureUserSubscription(userId) {
  await ensureSubscriptionTables();
  const uid = String(userId);

  const existing = await pool.query(
    `SELECT * FROM user_subscriptions WHERE user_id = $1 LIMIT 1`,
    [uid]
  );

  let sub;
  if (existing.rows.length > 0) {
    sub = existing.rows[0];
  } else {
    const emailHash = await getUserEmailHash(uid);
    let alreadyClaimedByEmail = false;
    if (emailHash) {
      const claimCheck = await pool.query(
        `SELECT 1 FROM claimed_free_trial_emails WHERE email_hash = $1 LIMIT 1`,
        [emailHash]
      );
      alreadyClaimedByEmail = claimCheck.rows.length > 0;
    }

    const inserted = await pool.query(
      `INSERT INTO user_subscriptions (
         user_id, plan_id, plan_name, amount_inr, product_limit, status, has_claimed_free_trial, starts_at, expires_at
       )
       VALUES ($1, 'free-forever', 'Free Forever', 0, $2, 'active', $3, NOW(), NULL)
       ON CONFLICT (user_id) DO NOTHING
       RETURNING *`,
      [uid, FREE_FOREVER_LIMIT, alreadyClaimedByEmail]
    );

    sub =
      inserted.rows[0] ||
      (
        await pool.query(
          `SELECT * FROM user_subscriptions WHERE user_id = $1 LIMIT 1`,
          [uid]
        )
      ).rows[0];
  }

  const formatted = formatSubscriptionState(sub);
  if (formatted.isFreeForever || formatted.isExpired) {
    await enforceExpiredProductLimits(uid, sub);
  }

  return formatted;
}

export async function claimFreeTrialPlan(userId) {
  await ensureSubscriptionTables();
  const uid = String(userId);
  const current = await ensureUserSubscription(uid);

  if (current.hasClaimedFreeTrial || current.plan_id === "free-trial") {
    const err = new Error(
      "You have already claimed your one-time 30-day Free Plan."
    );
    err.statusCode = 409;
    throw err;
  }

  if (!current.isFreeForever && !current.isExpired && Number(current.amount_inr) > 0) {
    const err = new Error(
      "You already have an active paid plan."
    );
    err.statusCode = 400;
    throw err;
  }

  const emailHash = await getUserEmailHash(uid);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const lockRes = await client.query(
      `SELECT * FROM user_subscriptions WHERE user_id = $1 FOR UPDATE`,
      [uid]
    );
    const lockedSub = lockRes.rows[0];
    if (!lockedSub || lockedSub.has_claimed_free_trial || lockedSub.plan_id === "free-trial") {
      const err = new Error(
        "You have already claimed your one-time 30-day Free Plan."
      );
      err.statusCode = 409;
      throw err;
    }

    if (emailHash) {
      const emailClaimCheck = await client.query(
        `SELECT 1 FROM claimed_free_trial_emails WHERE email_hash = $1 LIMIT 1`,
        [emailHash]
      );
      if (emailClaimCheck.rows.length > 0) {
        const err = new Error(
          "This email has already been used to claim the one-time 30-day Free Plan."
        );
        err.statusCode = 409;
        throw err;
      }
    }

    const trialRes = await client.query(
      `SELECT * FROM subscription_plans WHERE plan_id = 'free-trial' LIMIT 1`
    );
    const trial =
      trialRes.rows.length > 0
        ? formatPlanRow(trialRes.rows[0])
        : SUBSCRIPTION_PLANS["free-trial"];

    const durationDays = Number(trial.durationDays || 30);
    const productLimit = Number(trial.productLimit || 50);

    const updated = await client.query(
      `UPDATE user_subscriptions
       SET plan_id = $1,
           plan_name = $2,
           amount_inr = 0,
           product_limit = $3,
           status = 'active',
           has_claimed_free_trial = TRUE,
           starts_at = NOW(),
           expires_at = NOW() + ($4 || ' days')::INTERVAL,
           updated_at = NOW()
       WHERE user_id = $5
         AND has_claimed_free_trial = FALSE
       RETURNING *`,
      [trial.id, trial.name, productLimit, durationDays, uid]
    );

    if (updated.rows.length === 0) {
      const err = new Error(
        "You have already claimed your one-time 30-day Free Plan."
      );
      err.statusCode = 409;
      throw err;
    }

    if (emailHash) {
      await client.query(
        `INSERT INTO claimed_free_trial_emails (email_hash)
         VALUES ($1)
         ON CONFLICT (email_hash) DO NOTHING`,
        [emailHash]
      );
    }

    await client.query("COMMIT");
    return formatSubscriptionState(updated.rows[0]);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function initiatePlanPayment(userId, planId) {
  await ensureSubscriptionTables();
  const uid = String(userId);

  const planRes = await pool.query(
    `SELECT * FROM subscription_plans WHERE plan_id = $1 AND is_active = TRUE LIMIT 1`,
    [String(planId || "").trim()]
  );
  const plan = planRes.rows.length > 0 ? formatPlanRow(planRes.rows[0]) : null;
  if (!plan || plan.isFree) {
    const err = new Error("Please select a valid paid plan.");
    err.statusCode = 400;
    throw err;
  }

  const upiId = String(process.env.PLATFORM_UPI_ID || "").trim();
  const payeeName = String(
    process.env.PLATFORM_UPI_NAME || "CartGalaxy - No Rush Forge"
  ).trim();

  if (!upiId) {
    const err = new Error(
      "UPI payment receiver is not configured yet. Please contact support."
    );
    err.statusCode = 503;
    throw err;
  }

  // Prevent flooding if user already has a pending verification request
  const pendingCheck = await pool.query(
    `SELECT request_id
     FROM subscription_payment_requests
     WHERE user_id = $1 AND status = 'pending_verification'
     LIMIT 1`,
    [uid]
  );

  if (pendingCheck.rows.length > 0) {
    const err = new Error(
      "You already have a payment awaiting admin verification."
    );
    err.statusCode = 409;
    throw err;
  }

  // Expire older unsubmitted sessions for this user
  await pool.query(
    `UPDATE subscription_payment_requests
     SET status = 'expired'
     WHERE user_id = $1 AND status = 'awaiting_utr'`,
    [uid]
  );

  const referenceCode = `CG-${randomBytes(4).toString("hex").toUpperCase()}`;
  const upiParams = new URLSearchParams({
    pa: upiId,
    pn: payeeName,
    am: String(plan.amountInr),
    cu: "INR",
    tn: `${referenceCode} ${plan.name}`,
  });
  const upiUri = `upi://pay?${upiParams.toString()}`;
  const integrityHash = signPaymentIntegrity({
    userId: uid,
    referenceCode,
    upiId,
    amountInr: plan.amountInr,
  });

  const inserted = await pool.query(
    `INSERT INTO subscription_payment_requests (
       reference_code, user_id, plan_id, plan_name, amount_inr,
       product_limit, duration_days, upi_id, payee_name, upi_uri,
       integrity_hash, status, expires_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'awaiting_utr', NOW() + INTERVAL '30 minutes')
     RETURNING request_id, reference_code, plan_id, plan_name, amount_inr, product_limit, duration_days, upi_id, payee_name, upi_uri, integrity_hash, expires_at`,
    [
      referenceCode,
      uid,
      plan.id,
      plan.name,
      plan.amountInr,
      plan.productLimit,
      plan.durationDays,
      upiId,
      payeeName,
      upiUri,
      integrityHash,
    ]
  );

  return inserted.rows[0];
}

export async function submitPlanUtr(
  userId,
  { requestId, utrNumber, integrityHash }
) {
  await ensureSubscriptionTables();
  const uid = String(userId);
  const cleanUtr = String(utrNumber || "").trim().toUpperCase();

  if (!/^[A-Z0-9]{10,22}$/.test(cleanUtr)) {
    const err = new Error(
      "Please enter a valid 10–22 character UPI UTR / Transaction Reference ID."
    );
    err.statusCode = 400;
    throw err;
  }

  const parsedRequestId = Number(requestId);
  if (!Number.isInteger(parsedRequestId) || parsedRequestId <= 0 || parsedRequestId > 2147483647) {
    const err = new Error("Invalid payment request ID.");
    err.statusCode = 400;
    throw err;
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const reqResult = await client.query(
      `SELECT *
       FROM subscription_payment_requests
       WHERE request_id = $1 AND user_id = $2
       FOR UPDATE`,
      [parsedRequestId, uid]
    );

    if (reqResult.rows.length === 0) {
      const err = new Error("Payment session not found.");
      err.statusCode = 404;
      throw err;
    }

    const paymentReq = reqResult.rows[0];

    if (paymentReq.status !== "awaiting_utr") {
      const err = new Error(
        "This payment session has already been submitted or closed."
      );
      err.statusCode = 400;
      throw err;
    }

    if (new Date(paymentReq.expires_at).getTime() <= Date.now()) {
      await client.query(
        `UPDATE subscription_payment_requests SET status = 'expired' WHERE request_id = $1`,
        [paymentReq.request_id]
      );
      await client.query("COMMIT");
      const err = new Error(
        "This payment session expired. Please start a new payment session."
      );
      err.statusCode = 400;
      throw err;
    }

    const expectedHash = signPaymentIntegrity({
      userId: uid,
      referenceCode: paymentReq.reference_code,
      upiId: paymentReq.upi_id,
      amountInr: paymentReq.amount_inr,
    });

    if (
      !verifyPaymentIntegrity(expectedHash, paymentReq.integrity_hash) ||
      (integrityHash && !verifyPaymentIntegrity(expectedHash, integrityHash))
    ) {
      const err = new Error("Payment session integrity verification failed.");
      err.statusCode = 400;
      throw err;
    }

    const updated = await client.query(
      `UPDATE subscription_payment_requests
       SET utr_number = $1,
           status = 'pending_verification'
       WHERE request_id = $2
         AND status = 'awaiting_utr'
       RETURNING request_id, reference_code, plan_id, plan_name, amount_inr, utr_number, status, created_at`,
      [cleanUtr, paymentReq.request_id]
    );

    if (updated.rows.length === 0) {
      const err = new Error(
        "This payment session has already been submitted or closed."
      );
      err.statusCode = 400;
      throw err;
    }

    await client.query("COMMIT");
    return updated.rows[0];
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    if (err.code === "23505") {
      const dupErr = new Error(
        "This UTR / Transaction Reference has already been submitted."
      );
      dupErr.statusCode = 409;
      throw dupErr;
    }
    throw err;
  } finally {
    client.release();
  }
}
