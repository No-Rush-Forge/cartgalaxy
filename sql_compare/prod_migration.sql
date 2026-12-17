-- ============================================================================
-- CartGalaxy: Safe Production Schema Migration (Dev -> Prod)
-- Generated from sql_compare/dev_* vs sql_compare/prod_*
-- Safe to run in Production Supabase SQL Editor (wrapped in a transaction).
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. ALTER EXISTING TABLES (Constraints & Defaults)
-- ----------------------------------------------------------------------------

-- 1a. stores: allow 'Suspended' status in addition to 'Draft' and 'Published'
ALTER TABLE public.stores
  DROP CONSTRAINT IF EXISTS stores_status_check;

ALTER TABLE public.stores
  ADD CONSTRAINT stores_status_check
  CHECK (((status)::text = ANY ((ARRAY['Draft'::character varying, 'Published'::character varying, 'Suspended'::character varying])::text[])));

-- 1b. user_preferences: allow new accent colors (Pink, Green, Violet, Slate) + legacy ones
ALTER TABLE public.user_preferences
  DROP CONSTRAINT IF EXISTS chk_accent_color;

ALTER TABLE public.user_preferences
  DROP CONSTRAINT IF EXISTS user_preferences_accent_color_check;

ALTER TABLE public.user_preferences
  ADD CONSTRAINT user_preferences_accent_color_check
  CHECK (((accent_color)::text = ANY ((ARRAY['Pink'::character varying, 'Green'::character varying, 'Violet'::character varying, 'Slate'::character varying, 'Blue'::character varying, 'Purple'::character varying, 'Orange'::character varying])::text[])));

ALTER TABLE public.user_preferences
  ALTER COLUMN accent_color SET DEFAULT 'Violet'::character varying;


-- ----------------------------------------------------------------------------
-- 2. CREATE NEW TABLES
-- ----------------------------------------------------------------------------

-- 2a. platform_settings
CREATE TABLE IF NOT EXISTS public.platform_settings (
  setting_id INTEGER PRIMARY KEY DEFAULT 1,
  platform_name VARCHAR(120) NOT NULL DEFAULT 'CartGalaxy',
  support_email VARCHAR(255) NOT NULL DEFAULT 'support@cartgalaxy.app',
  platform_status VARCHAR(40) NOT NULL DEFAULT 'Operational',
  allow_registrations BOOLEAN NOT NULL DEFAULT TRUE,
  allow_new_stores BOOLEAN NOT NULL DEFAULT TRUE,
  maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.platform_settings (setting_id)
VALUES (1)
ON CONFLICT (setting_id) DO NOTHING;

-- 2b. registration_email_otps
CREATE TABLE IF NOT EXISTS public.registration_email_otps (
  otp_id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  account_type VARCHAR(30) NOT NULL,
  otp_hash VARCHAR(255) NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  is_used BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reg_otps_lookup
  ON public.registration_email_otps USING btree (email, account_type, is_used, created_at DESC);

-- 2c. subscription_plans
CREATE TABLE IF NOT EXISTS public.subscription_plans (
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

-- Seed default subscription plans (safe if already present)
INSERT INTO public.subscription_plans (
  plan_id, name, amount_inr, duration_days, product_limit,
  period_label, description, features, is_free, highlighted,
  is_active, sort_order
)
VALUES
  (
    'free-forever',
    'Free Forever',
    0,
    36500,
    10,
    '/ forever',
    'Use CartGalaxy free forever with up to 10 products.',
    '["Up to 10 Products Forever","Custom Store Link & QR Code","WhatsApp & CartGalaxy Orders","Delivery, Pickup & Cash/UPI/Bank","Zero Payment Gateway Fees"]'::jsonb,
    TRUE,
    FALSE,
    TRUE,
    0
  ),
  (
    'free-trial',
    'First Month Free',
    0,
    30,
    50,
    '/ first 1 month',
    'Start free for your first 30 days with up to 50 products.',
    '["Up to 50 Products","Custom Store Link & QR Code","WhatsApp & CartGalaxy Orders","Delivery, Pickup & Cash/UPI/Bank","OTP Verification & Image Safety"]'::jsonb,
    TRUE,
    FALSE,
    TRUE,
    1
  ),
  (
    'starter-monthly',
    'Starter Monthly',
    99,
    30,
    50,
    '/ month',
    'Continue after your free month with up to 50 products.',
    '["Up to 50 Products","30 Days Validity","Custom Store Link & QR Code","WhatsApp & CartGalaxy Orders","Custom Theme & Brand Colors"]'::jsonb,
    FALSE,
    FALSE,
    TRUE,
    2
  ),
  (
    'growth-monthly',
    'Growth Monthly',
    149,
    30,
    100,
    '/ month',
    'Scale up to 100 products for your growing store.',
    '["Up to 100 Products","30 Days Validity","Custom Store Link & QR Code","WhatsApp & CartGalaxy Orders","Customer & Order Analytics"]'::jsonb,
    FALSE,
    TRUE,
    TRUE,
    3
  ),
  (
    'starter-3m',
    'Starter 3-Month Pack',
    269,
    90,
    50,
    '/ 3 months',
    'Full 3 months access for up to 50 products.',
    '["Up to 50 Products","Full 3 Months Validity","Custom Store Link & QR Code","WhatsApp & CartGalaxy Orders","Custom Theme & Brand Colors"]'::jsonb,
    FALSE,
    FALSE,
    TRUE,
    4
  ),
  (
    'growth-3m',
    'Growth 3-Month Pack',
    399,
    90,
    100,
    '/ 3 months',
    'Full 3 months access for up to 100 products.',
    '["Up to 100 Products","Full 3 Months Validity","Custom Store Link & QR Code","WhatsApp & CartGalaxy Orders","Customer & Order Analytics"]'::jsonb,
    FALSE,
    FALSE,
    TRUE,
    5
  )
ON CONFLICT (plan_id) DO NOTHING;

-- 2d. user_subscriptions
CREATE TABLE IF NOT EXISTS public.user_subscriptions (
  subscription_id SERIAL PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE,
  plan_id VARCHAR(40) NOT NULL,
  plan_name VARCHAR(80) NOT NULL,
  amount_inr INTEGER NOT NULL DEFAULT 0,
  product_limit INTEGER NOT NULL DEFAULT 10,
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  has_claimed_free_trial BOOLEAN NOT NULL DEFAULT FALSE
);

-- 2e. subscription_payment_requests
CREATE TABLE IF NOT EXISTS public.subscription_payment_requests (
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

CREATE INDEX IF NOT EXISTS idx_sub_req_user_status
  ON public.subscription_payment_requests USING btree (user_id, status, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_sub_unique_active_utr
  ON public.subscription_payment_requests USING btree (upper((utr_number)::text))
  WHERE ((utr_number IS NOT NULL) AND ((status)::text = ANY ((ARRAY['pending_verification'::character varying, 'approved'::character varying])::text[])));

-- 2f. subscription_expiry_reminders
CREATE TABLE IF NOT EXISTS public.subscription_expiry_reminders (
  reminder_id SERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  subscription_expires_at TIMESTAMPTZ NOT NULL,
  milestone_days INTEGER NOT NULL,
  channel VARCHAR(30) NOT NULL DEFAULT 'whatsapp',
  sent_by TEXT,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, subscription_expires_at, milestone_days)
);

COMMIT;
