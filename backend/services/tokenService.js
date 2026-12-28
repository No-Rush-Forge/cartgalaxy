import jwt from "jsonwebtoken";
import { createHash, randomBytes } from "crypto";
import pool from "../config/db.js";

let refreshTableReady = false;

export async function ensureRefreshTokensTable() {
  if (refreshTableReady) return;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.refresh_tokens (
      token_id SERIAL PRIMARY KEY,
      token_hash VARCHAR(64) UNIQUE NOT NULL,
      subject_type VARCHAR(20) NOT NULL,
      subject_id TEXT NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      revoked_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_refresh_tokens_subject
      ON public.refresh_tokens (subject_type, subject_id, revoked_at);
  `);

  refreshTableReady = true;
}

function getRefreshSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured.");
  }
  return process.env.JWT_REFRESH_SECRET || `${process.env.JWT_SECRET}:refresh`;
}

function hashToken(rawToken) {
  return createHash("sha256").update(String(rawToken)).digest("hex");
}

export async function issueAuthTokens({
  subjectType,
  subjectId,
  accessPayload,
  accessExpiresIn = "15m",
  refreshExpiresIn = "30d",
}) {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured.");
  }

  await ensureRefreshTokensTable();

  const token = jwt.sign(accessPayload, process.env.JWT_SECRET, {
    expiresIn: accessExpiresIn,
  });

  const refreshToken = jwt.sign(
    {
      subject_id: String(subjectId),
      subject_type: subjectType,
      token_use: "refresh",
      jti: randomBytes(16).toString("hex"),
    },
    getRefreshSecret(),
    { expiresIn: refreshExpiresIn }
  );

  const decodedRefresh = jwt.decode(refreshToken);
  const expiresAt = decodedRefresh?.exp
    ? new Date(decodedRefresh.exp * 1000)
    : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  await pool.query(
    `INSERT INTO public.refresh_tokens (token_hash, subject_type, subject_id, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [hashToken(refreshToken), subjectType, String(subjectId), expiresAt]
  );

  return { token, refreshToken };
}

export async function verifyAndRotateRefreshToken(
  rawRefreshToken,
  expectedSubjectType
) {
  if (!rawRefreshToken || typeof rawRefreshToken !== "string") {
    const err = new Error("Refresh token is required.");
    err.statusCode = 401;
    throw err;
  }

  await ensureRefreshTokensTable();

  let decoded;
  try {
    decoded = jwt.verify(rawRefreshToken, getRefreshSecret());
  } catch {
    const err = new Error("Session expired. Please log in again.");
    err.statusCode = 401;
    throw err;
  }

  if (
    decoded?.token_use !== "refresh" ||
    decoded?.subject_type !== expectedSubjectType ||
    !decoded?.subject_id
  ) {
    const err = new Error("Invalid refresh token.");
    err.statusCode = 401;
    throw err;
  }

  // Allow a 15-second grace window on recently rotated refresh tokens so
  // concurrent requests/tabs don't falsely fail with 401 during rotation.
  const rotated = await pool.query(
    `UPDATE public.refresh_tokens
     SET revoked_at = COALESCE(revoked_at, NOW())
     WHERE token_hash = $1
       AND subject_type = $2
       AND (revoked_at IS NULL OR revoked_at > NOW() - INTERVAL '15 seconds')
       AND expires_at > NOW()
     RETURNING subject_id`,
    [hashToken(rawRefreshToken), expectedSubjectType]
  );

  if (rotated.rows.length === 0) {
    const err = new Error("Session expired or revoked. Please log in again.");
    err.statusCode = 401;
    throw err;
  }

  return {
    subjectId: rotated.rows[0].subject_id,
    iat: decoded.iat,
  };
}

export async function revokeRefreshToken(rawRefreshToken) {
  if (!rawRefreshToken || typeof rawRefreshToken !== "string") return;
  await ensureRefreshTokensTable();
  await pool.query(
    `UPDATE public.refresh_tokens
     SET revoked_at = NOW()
     WHERE token_hash = $1 AND revoked_at IS NULL`,
    [hashToken(rawRefreshToken)]
  );
}

export async function revokeAllSubjectRefreshTokens(subjectType, subjectId) {
  if (!subjectId) return;
  await ensureRefreshTokensTable();
  await pool.query(
    `UPDATE public.refresh_tokens
     SET revoked_at = NOW()
     WHERE subject_type = $1 AND subject_id = $2 AND revoked_at IS NULL`,
    [subjectType, String(subjectId)]
  );
}
