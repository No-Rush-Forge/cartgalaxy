import jwt from "jsonwebtoken";
import pool from "../config/db.js";

const customerAuthMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Customer authentication required.",
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Prevent store-owner tokens from accessing customer routes
    if (decoded.token_type !== "customer" || !decoded.customer_id) {
      return res.status(403).json({
        success: false,
        message: "Invalid customer access token.",
      });
    }

    // Verify customer still exists and is active
    const result = await pool.query(
      `
      SELECT
        customer_id,
        full_name,
        email,
        phone,
        is_active
      FROM customers
      WHERE customer_id = $1
      `,
      [decoded.customer_id],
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

    req.customer = customer;

    next();
  } catch (error) {
    console.error("Customer Auth Middleware Error:", error);

    return res.status(401).json({
      success: false,
      message: "Invalid or expired customer token.",
    });
  }
};

export default customerAuthMiddleware;
