import jwt from "jsonwebtoken";
import pool from "../config/db.js";

let passwordChangedColReady = false;
async function ensureUserPasswordChangedCol() {
  if (passwordChangedColReady) return;
  await pool.query(
    `ALTER TABLE public.users ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;`
  );
  passwordChangedColReady = true;
}

const authMiddleware = async (req, res, next) => {
  try {
    await ensureUserPasswordChangedCol();

    // Get Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Access denied.",
      });
    }

    // Extract token
    const token = authHeader.split(" ")[1];

    // Verify JWT
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded?.token_type === "customer" || !decoded?.user_id) {
      return res.status(403).json({
        success: false,
        message: "Merchant or admin authentication required.",
      });
    }

    // Check current user status from database
    const result = await pool.query(
      `
      SELECT
        user_id,
        email,
        role,
        is_active,
        password_changed_at
      FROM users
      WHERE user_id = $1
      `,
      [decoded.user_id],
    );

    // User no longer exists
    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "User account not found.",
      });
    }

    const currentUser = result.rows[0];

    // Block inactive users
    if (!currentUser.is_active) {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive.",
      });
    }

    // Invalidate tokens issued before the last password change/reset
    if (
      currentUser.password_changed_at &&
      decoded.iat &&
      decoded.iat * 1000 < new Date(currentUser.password_changed_at).getTime() - 1000
    ) {
      return res.status(401).json({
        success: false,
        message: "Session expired after password change. Please log in again.",
      });
    }

    // Store CURRENT user information
    req.user = {
      user_id: currentUser.user_id,
      email: currentUser.email,
      role: currentUser.role,
    };

    next();

  } catch (error) {
    console.error("Auth Middleware Error:", error);

    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        code: "TOKEN_EXPIRED",
        message: "Invalid or expired token.",
      });
    }

    return res.status(401).json({
      success: false,
      message: "Invalid or expired token.",
    });
  }
};

export default authMiddleware;