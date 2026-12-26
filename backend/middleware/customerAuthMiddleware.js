
import jwt from "jsonwebtoken";
import pool from "../config/db.js";

let customerPwdColReady = false;
async function ensureCustomerPasswordChangedCol() {
  if (customerPwdColReady) return;
  await pool.query(
    `ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;`
  );
  customerPwdColReady = true;
}

const customerAuthMiddleware = async (req, res, next) => {
  try {
    await ensureCustomerPasswordChangedCol();
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Customer authentication token is required.",
      });
    }

    const token = authHeader.split(" ")[1];

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured.");
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Prevent store-owner tokens from accessing customer routes
    if (
      decoded.token_type !== "customer" ||
      !decoded.customer_id
    ) {
      return res.status(403).json({
        success: false,
        message: "Customer access only.",
      });
    }

    const result = await pool.query(
  `SELECT
     customer_id,
     full_name,
     email,
     phone,
     delivery_address,
     delivery_city,
     delivery_state,
     delivery_postal_code,
     delivery_country,
     is_active,
     password_changed_at
   FROM customers
   WHERE customer_id = $1
   LIMIT 1`,
  [decoded.customer_id]
);

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Customer account not found.",
      });
    }

    const customer = result.rows[0];

    if (!customer.is_active) {
      return res.status(403).json({
        success: false,
        message: "Customer account is inactive.",
      });
    }

    if (
      customer.password_changed_at &&
      decoded.iat &&
      decoded.iat * 1000 < new Date(customer.password_changed_at).getTime() - 1000
    ) {
      return res.status(401).json({
        success: false,
        message: "Session expired after password reset. Please log in again.",
      });
    }

    req.customer = customer;

    next();
  } catch (error) {
    console.error("Customer Authentication Error:", error);

    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        code: "TOKEN_EXPIRED",
        message: "Invalid or expired customer token.",
      });
    }

    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired customer token.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Customer authentication failed.",
    });
  }
};

export default customerAuthMiddleware;
