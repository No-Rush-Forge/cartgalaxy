import pool from "../config/db.js";

const CACHE_TTL_MS = 15000;
let cachedSettings = null;
let cacheExpiresAt = 0;
let tableInitialized = false;

export async function ensurePlatformSettingsTable() {
  if (tableInitialized) return;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS platform_settings (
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
    INSERT INTO platform_settings (setting_id)
    VALUES (1)
    ON CONFLICT (setting_id) DO NOTHING;
  `);

  tableInitialized = true;
}

export function invalidatePlatformSettingsCache() {
  cachedSettings = null;
  cacheExpiresAt = 0;
}

export async function getPlatformSettings() {
  if (cachedSettings && Date.now() < cacheExpiresAt) {
    return cachedSettings;
  }

  await ensurePlatformSettingsTable();

  const result = await pool.query(
    `SELECT * FROM platform_settings WHERE setting_id = 1 LIMIT 1`
  );
  const row = result.rows[0] || {};

  cachedSettings = {
    platformName: row.platform_name || "CartGalaxy",
    supportEmail: row.support_email || "support@cartgalaxy.app",
    platformStatus: row.platform_status || "Operational",
    allowRegistrations: row.allow_registrations ?? true,
    allowNewStores: row.allow_new_stores ?? true,
    maintenanceMode: row.maintenance_mode ?? false,
  };
  cacheExpiresAt = Date.now() + CACHE_TTL_MS;

  return cachedSettings;
}
