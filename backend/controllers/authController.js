import bcrypt from "bcryptjs";
import pool from "../config/db.js";
import jwt from "jsonwebtoken";
import { randomBytes, createHash } from "crypto";
import { sendPasswordResetLink } from "../services/emailService.js";

const registerUser = async (req, res) => {
  try {
    // Get values from request

    console.log("Body:", req.body);

    const { fullName, email, password } = req.body;

    // Basic validation
    if (!fullName || !email || !password) {
      return res.json({
        success: false,
        message: "All fields are required.",
      });
    }

    // Check if email already exists
    const existingUser = await pool.query(
      "SELECT user_id FROM users WHERE email = $1",
      [email],
    );

    if (existingUser.rows.length > 0) {
      return res.json({
        success: false,
        message: "Email is already registered.",
      });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Insert user
    const result = await pool.query(
      `INSERT INTO users (
      full_name,
      email,
      password_hash)
      VALUES
      ($1,$2,$3)
      RETURNING
        user_id,
        full_name,
        email,
        created_at`,
      [fullName, email, passwordHash],
    );

    const user = result.rows[0];

    return res.json({
      success: true,
      message: "Account created successfully.",
      data: user,
    });
  } catch (error) {
    console.error("Register Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

// Login
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validation
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and Password are required.",
      });
    }

    // Find user
    const result = await pool.query(
      `SELECT *
       FROM users
       WHERE email = $1`,
      [email.toLowerCase()],
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const user = result.rows[0];

    // Compare password
    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    // Generate JWT
    const token = jwt.sign(
      {
        user_id: user.user_id,
        email: user.email,
        role: user.role,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "7d",
      },
    );

    // Update last login (optional for now)
    await pool.query(
      `UPDATE users
     SET last_login = NOW()
     WHERE user_id = $1`,
      [user.user_id],
    );

    return res.json({
      success: true,
      message: "Login Successful.",
      token,
      user: {
        user_id: user.user_id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error.",
    });
  }
};


// ========================================
// REQUEST STORE OWNER PASSWORD RESET
// ========================================

const requestPasswordReset = async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    const result = await pool.query(
      `SELECT user_id, email
       FROM users
       WHERE LOWER(email) = $1
       LIMIT 1`,
      [email]
    );

    // Do not reveal whether an account exists.
    if (result.rows.length === 0) {
      return res.json({
        success: true,
        message: "If an account exists, a password reset link will be sent.",
      });
    }

    const user = result.rows[0];

    // Generate a secure random token.
    const resetToken = randomBytes(32).toString("hex");

    // Store only the SHA-256 hash.
    const tokenHash = createHash("sha256")
      .update(resetToken)
      .digest("hex");

    const frontendUrl = process.env.FRONTEND_URL;

    if (!frontendUrl) {
      throw new Error("FRONTEND_URL is not configured.");
    }

    const resetUrl =
      `${frontendUrl.replace(/\/$/, "")}/reset-password?token=${resetToken}`;

    // Invalidate previous reset links.
    await pool.query(
      `UPDATE user_password_reset_tokens
       SET is_used = TRUE
       WHERE user_id = $1
       AND is_used = FALSE`,
      [user.user_id]
    );

    // Save new reset token.
    await pool.query(
      `INSERT INTO user_password_reset_tokens
       (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '10 minutes')`,
      [user.user_id, tokenHash]
    );

    try {
      await sendPasswordResetLink(user.email, resetUrl);
    } catch (emailError) {
      console.error("Store owner reset email failed:", emailError.message);

      // Invalidate the token if email delivery fails.
      await pool.query(
        `UPDATE user_password_reset_tokens
         SET is_used = TRUE
         WHERE token_hash = $1`,
        [tokenHash]
      );

      return res.status(503).json({
        success: false,
        message: "Unable to send the password reset email. Please try again.",
      });
    }

    return res.json({
      success: true,
      message: "If an account exists, a password reset link will be sent.",
    });
  } catch (error) {
    console.error("Request Password Reset Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to process your request.",
    });
  }
};


// ========================================
// RESET STORE OWNER PASSWORD
// ========================================

const resetPassword = async (req, res) => {
  const { token, newPassword } = req.body;

  if (
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/i.test(token)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid or expired password reset link.",
    });
  }

  if (
    typeof newPassword !== "string" ||
    newPassword.length < 8
  ) {
    return res.status(400).json({
      success: false,
      message: "Password must contain at least 8 characters.",
    });
  }

  const client = await pool.connect();

  try {
    const tokenHash = createHash("sha256")
      .update(token)
      .digest("hex");

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await client.query("BEGIN");

    const result = await client.query(
      `SELECT reset_id, user_id
       FROM user_password_reset_tokens
       WHERE token_hash = $1
       AND is_used = FALSE
       AND expires_at > NOW()
       FOR UPDATE`,
      [tokenHash]
    );

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        success: false,
        message: "This password reset link is invalid or expired.",
      });
    }

    const resetRecord = result.rows[0];

    // Update password.
    await client.query(
      `UPDATE users
       SET password_hash = $1
       WHERE user_id = $2`,
      [passwordHash, resetRecord.user_id]
    );

    // Invalidate all reset links for this account.
    await client.query(
      `UPDATE user_password_reset_tokens
       SET is_used = TRUE
       WHERE user_id = $1`,
      [resetRecord.user_id]
    );

    await client.query("COMMIT");

    return res.json({
      success: true,
      message: "Password reset successfully. Please log in.",
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Reset Password Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to reset your password.",
    });
  } finally {
    client.release();
  }
};

export {
  registerUser,
  loginUser,
  requestPasswordReset,
  resetPassword,
};