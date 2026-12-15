import bcrypt from "bcrypt";
import { randomInt } from "crypto";
import pool from "../config/db.js";
import { sendRegistrationOtp } from "./emailService.js";

let tableInitialized = false;

async function ensureRegistrationOtpTable(clientOrPool = pool) {
  if (tableInitialized) return;

  await clientOrPool.query(`
    CREATE TABLE IF NOT EXISTS registration_email_otps (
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
      ON registration_email_otps (email, account_type, is_used, created_at DESC);
  `);

  tableInitialized = true;
}

/**
 * Generates, stores (hashed), and sends a 6-digit registration OTP.
 * Enforces a 60-second resend cooldown per email + accountType.
 */
export async function issueRegistrationOtp({ email, accountType }) {
  const cleanEmail = String(email || "").trim().toLowerCase();

  await ensureRegistrationOtpTable();

  const otp = String(randomInt(100000, 1000000));

  // Enforce 60-second resend cooldown while hashing the new OTP in parallel
  const [recent, otpHash] = await Promise.all([
    pool.query(
      `SELECT created_at
       FROM registration_email_otps
       WHERE email = $1
         AND account_type = $2
         AND is_used = FALSE
         AND created_at > NOW() - INTERVAL '60 seconds'
       ORDER BY created_at DESC
       LIMIT 1`,
      [cleanEmail, accountType]
    ),
    bcrypt.hash(otp, 10),
  ]);

  if (recent.rows.length > 0) {
    const secondsElapsed = Math.floor(
      (Date.now() - new Date(recent.rows[0].created_at).getTime()) / 1000
    );
    const waitSeconds = Math.max(1, 60 - secondsElapsed);
    const err = new Error(
      `Please wait ${waitSeconds}s before requesting a new verification code.`
    );
    err.statusCode = 429;
    throw err;
  }

  // Invalidate previous unused OTPs and insert the new one in a single round-trip
  const inserted = await pool.query(
    `WITH invalidated AS (
       UPDATE registration_email_otps
       SET is_used = TRUE
       WHERE email = $1
         AND account_type = $2
         AND is_used = FALSE
     )
     INSERT INTO registration_email_otps (email, account_type, otp_hash, expires_at)
     VALUES ($1, $2, $3, NOW() + INTERVAL '10 minutes')
     RETURNING otp_id`,
    [cleanEmail, accountType, otpHash]
  );

  const otpId = inserted.rows[0].otp_id;

  try {
    await sendRegistrationOtp(cleanEmail, otp, { accountType });
  } catch (sendError) {
    // Mark OTP unused/invalid if delivery failed so user isn't blocked by cooldown
    await pool
      .query(`DELETE FROM registration_email_otps WHERE otp_id = $1`, [otpId])
      .catch(() => {});
    throw sendError;
  }

  return {
    success: true,
    message: "Verification OTP sent to your email.",
  };
}

/**
 * Verifies a 6-digit registration OTP inside a transaction.
 * Enforces 10-minute expiry and max 5 incorrect attempts.
 */
export async function verifyRegistrationOtp({ email, accountType, otp }) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanOtp = String(otp || "").trim();

  if (!/^\d{6}$/.test(cleanOtp)) {
    return { valid: false, statusCode: 400, message: "Please enter a valid 6-digit OTP." };
  }

  await ensureRegistrationOtpTable();

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `SELECT otp_id, otp_hash, attempts, expires_at
       FROM registration_email_otps
       WHERE email = $1
         AND account_type = $2
         AND is_used = FALSE
       ORDER BY created_at DESC
       LIMIT 1
       FOR UPDATE`,
      [cleanEmail, accountType]
    );

    if (result.rows.length === 0) {
      await client.query("COMMIT");
      return {
        valid: false,
        statusCode: 400,
        message: "No active verification code found. Please request a new OTP.",
      };
    }

    const record = result.rows[0];

    if (new Date(record.expires_at).getTime() < Date.now()) {
      await client.query(
        `UPDATE registration_email_otps SET is_used = TRUE WHERE otp_id = $1`,
        [record.otp_id]
      );
      await client.query("COMMIT");
      return {
        valid: false,
        statusCode: 400,
        message: "Verification OTP has expired. Please request a new one.",
      };
    }

    if (record.attempts >= 5) {
      await client.query(
        `UPDATE registration_email_otps SET is_used = TRUE WHERE otp_id = $1`,
        [record.otp_id]
      );
      await client.query("COMMIT");
      return {
        valid: false,
        statusCode: 429,
        message: "Too many incorrect attempts. Please request a new OTP.",
      };
    }

    const isMatch = await bcrypt.compare(cleanOtp, record.otp_hash);

    if (!isMatch) {
      const nextAttempts = record.attempts + 1;
      await client.query(
        `UPDATE registration_email_otps
         SET attempts = $1,
             is_used = CASE WHEN $1 >= 5 THEN TRUE ELSE is_used END
         WHERE otp_id = $2`,
        [nextAttempts, record.otp_id]
      );
      await client.query("COMMIT");

      return {
        valid: false,
        statusCode: nextAttempts >= 5 ? 429 : 400,
        message:
          nextAttempts >= 5
            ? "Too many incorrect attempts. Please request a new OTP."
            : "Invalid verification OTP.",
      };
    }

    await client.query(
      `UPDATE registration_email_otps SET is_used = TRUE WHERE otp_id = $1`,
      [record.otp_id]
    );
    await client.query("COMMIT");

    return { valid: true };
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Ignore rollback errors
    }
    throw error;
  } finally {
    client.release();
  }
}
