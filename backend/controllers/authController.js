import bcrypt from "bcrypt";
import pool from "../config/db.js";
import { randomBytes, createHash } from "crypto";
import { sendPasswordResetLink } from "../services/emailService.js";
import { validateEmailAddress } from "../utils/emailValidator.js";
import {
  issueRegistrationOtp,
  verifyRegistrationOtp,
} from "../services/registrationOtpService.js";
import { getPlatformSettings } from "../services/platformSettingsService.js";
import {
  issueAuthTokens,
  revokeAllSubjectRefreshTokens,
  revokeRefreshToken,
  verifyAndRotateRefreshToken,
} from "../services/tokenService.js";

const sendRegisterOtp = async (req, res) => {
  try {
    const platformSettings = await getPlatformSettings();
    if (!platformSettings.allowRegistrations) {
      return res.status(403).json({
        success: false,
        message:
          "New registrations are currently paused by the administrator.",
      });
    }
    const fullName = String(req.body?.fullName || "").trim();
    const password = String(req.body?.password || "");
    const emailValidation = await validateEmailAddress(req.body?.email);

    if (!fullName || !req.body?.email || !password) {
      return res.status(400).json({
        success: false,
        message: "All fields are required.",
      });
    }

    if (!emailValidation.valid) {
      return res.status(400).json({
        success: false,
        message: emailValidation.message,
      });
    }

    if (password.length < 8 || !/\d/.test(password)) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters and include a number.",
      });
    }

    const existingUser = await pool.query(
      "SELECT user_id FROM users WHERE LOWER(email) = $1",
      [emailValidation.email],
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered.",
      });
    }

    const result = await issueRegistrationOtp({
      email: emailValidation.email,
      accountType: "merchant",
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error("Send Register OTP Error:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Unable to send verification OTP.",
    });
  }
};

const registerUser = async (req, res) => {
  try {
    const fullName = String(req.body?.fullName || "").trim();
    const password = String(req.body?.password || "");
    const otp = String(req.body?.otp || "").trim();
    const emailValidation = await validateEmailAddress(req.body?.email);

    // Basic validation
    if (!fullName || !req.body?.email || !password) {
      return res.status(400).json({
        success: false,
        message: "All fields are required.",
      });
    }

    if (!emailValidation.valid) {
      return res.status(400).json({
        success: false,
        message: emailValidation.message,
      });
    }

    if (password.length < 8 || !/\d/.test(password)) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters and include a number.",
      });
    }

    // Check if email already exists
    const platformSettings = await getPlatformSettings();
    if (!platformSettings.allowRegistrations) {
      return res.status(403).json({
        success: false,
        message:
          "New registrations are currently paused by the administrator.",
      });
    }

    const existingUser = await pool.query(
      "SELECT user_id FROM users WHERE LOWER(email) = $1",
      [emailValidation.email],
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered.",
      });
    }

    // Verify email OTP
    const otpResult = await verifyRegistrationOtp({
      email: emailValidation.email,
      accountType: "merchant",
      otp,
    });

    if (!otpResult.valid) {
      return res.status(otpResult.statusCode || 400).json({
        success: false,
        message: otpResult.message,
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
      [fullName, emailValidation.email, passwordHash],
    );

    const user = result.rows[0];

    return res.status(201).json({
      success: true,
      message: "Account created successfully.",
      data: user,
    });
  } catch (error) {
    console.error("Register Error:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Email is already registered.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

// Login
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    // Validation
    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and Password are required.",
      });
    }

    // Find user
    const result = await pool.query(
      `SELECT *
       FROM users
       WHERE LOWER(email) = $1`,
      [String(email).trim().toLowerCase()],
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const user = result.rows[0];

    // Compare password first so suspended status is not leaked on wrong password
    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (user.is_active === false) {
      return res.status(403).json({
        success: false,
        message: "Your account has been suspended. Please contact support.",
      });
    }

    // Generate access & refresh tokens
    const { token, refreshToken } = await issueAuthTokens({
      subjectType: "user",
      subjectId: user.user_id,
      accessPayload: {
        user_id: user.user_id,
        email: user.email,
        role: user.role,
      },
    });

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
      refreshToken,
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
    newPassword.length < 8 ||
    !/\d/.test(newPassword)
  ) {
    return res.status(400).json({
      success: false,
      message: "Password must be at least 8 characters and include a number.",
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

    // Update password and invalidate existing sessions.
    await client.query(
      `UPDATE users
       SET password_hash = $1,
           password_changed_at = NOW()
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

    await revokeAllSubjectRefreshTokens("user", resetRecord.user_id).catch(
      () => {}
    );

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

const refreshUserToken = async (req, res) => {
  try {
    const rawRefreshToken = req.body?.refreshToken;
    const { subjectId, iat } = await verifyAndRotateRefreshToken(
      rawRefreshToken,
      "user"
    );

    const result = await pool.query(
      `SELECT user_id, full_name, email, role, is_active, password_changed_at
       FROM users
       WHERE user_id = $1
       LIMIT 1`,
      [subjectId]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "User account not found.",
      });
    }

    const user = result.rows[0];
    if (!user.is_active) {
      await revokeAllSubjectRefreshTokens("user", user.user_id);
      return res.status(403).json({
        success: false,
        message: "Your account has been suspended. Please contact support.",
      });
    }

    if (
      user.password_changed_at &&
      iat &&
      iat * 1000 < new Date(user.password_changed_at).getTime() - 1000
    ) {
      await revokeAllSubjectRefreshTokens("user", user.user_id);
      return res.status(401).json({
        success: false,
        message: "Session expired after password change. Please log in again.",
      });
    }

    const { token, refreshToken } = await issueAuthTokens({
      subjectType: "user",
      subjectId: user.user_id,
      accessPayload: {
        user_id: user.user_id,
        email: user.email,
        role: user.role,
      },
    });

    return res.status(200).json({
      success: true,
      token,
      refreshToken,
      user: {
        user_id: user.user_id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    console.error("Refresh User Token Error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to refresh session.",
    });
  }
};

const logoutUser = async (req, res) => {
  try {
    await revokeRefreshToken(req.body?.refreshToken);
    return res.status(200).json({ success: true });
  } catch {
    return res.status(200).json({ success: true });
  }
};

export {
  sendRegisterOtp,
  registerUser,
  loginUser,
  requestPasswordReset,
  resetPassword,
  refreshUserToken,
  logoutUser,
};