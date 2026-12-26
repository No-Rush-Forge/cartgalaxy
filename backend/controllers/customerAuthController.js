import bcrypt from "bcrypt";
import { randomBytes, randomInt, createHash } from "crypto";
import pool from "../config/db.js";
import { sendPasswordResetOtp } from "../services/emailService.js";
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

// SEND CUSTOMER REGISTRATION OTP (when email is provided)
export const sendCustomerRegisterOtp = async (req, res) => {
  try {
    const platformSettings = await getPlatformSettings();
    if (!platformSettings.allowRegistrations) {
      return res.status(403).json({
        success: false,
        message:
          "New registrations are currently paused by the administrator.",
      });
    }

    let { fullName, email, phone, password } = req.body;

    fullName = fullName?.trim();
    phone = phone?.trim().replace(/[^\d+]/g, "") || null;

    if (!fullName || !password) {
      return res.status(400).json({
        success: false,
        message: "Full name and password are required.",
      });
    }

    if (!email || !String(email).trim()) {
      return res.status(400).json({
        success: false,
        message: "Email address is required for email verification.",
      });
    }

    const emailValidation = await validateEmailAddress(email);
    if (!emailValidation.valid) {
      return res.status(400).json({
        success: false,
        message: emailValidation.message,
      });
    }

    if (phone && !/^\+?\d{7,15}$/.test(phone)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid mobile number.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters.",
      });
    }

    const existingCustomer = await pool.query(
      `SELECT customer_id
       FROM customers
       WHERE LOWER(email) = $1
          OR ($2::text IS NOT NULL AND phone = $2)`,
      [emailValidation.email, phone],
    );

    if (existingCustomer.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Email or mobile number is already registered.",
      });
    }

    const result = await issueRegistrationOtp({
      email: emailValidation.email,
      accountType: "customer",
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error("Send Customer Register OTP Error:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Unable to send verification OTP.",
    });
  }
};

// CUSTOMER REGISTRATION
export const registerCustomer = async (req, res) => {
  try {
    let { fullName, email, phone, password, otp } = req.body;

    fullName = fullName?.trim();
    email = email?.trim().toLowerCase() || null;
    phone = phone?.trim().replace(/[^\d+]/g, "") || null;

    if (!fullName || !password) {
      return res.status(400).json({
        success: false,
        message: "Full name and password are required.",
      });
    }

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email address is required.",
      });
    }

    const emailValidation = await validateEmailAddress(email);
    if (!emailValidation.valid) {
      return res.status(400).json({
        success: false,
        message: emailValidation.message,
      });
    }
    email = emailValidation.email;

    if (phone && !/^\+?\d{7,15}$/.test(phone)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid mobile number.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters.",
      });
    }

    const existingCustomer = await pool.query(
      `SELECT customer_id
       FROM customers
       WHERE ($1::text IS NOT NULL AND LOWER(email) = $1)
          OR ($2::text IS NOT NULL AND phone = $2)`,
      [email, phone],
    );

    const platformSettings = await getPlatformSettings();
    if (!platformSettings.allowRegistrations) {
      return res.status(403).json({
        success: false,
        message:
          "New registrations are currently paused by the administrator.",
      });
    }

    if (existingCustomer.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Email or mobile number is already registered.",
      });
    }

    // Always require & verify email OTP on customer registration
    const otpResult = await verifyRegistrationOtp({
      email,
      accountType: "customer",
      otp,
    });

    if (!otpResult.valid) {
      return res.status(otpResult.statusCode || 400).json({
        success: false,
        message: otpResult.message,
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO customers
       (full_name, email, phone, password_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING customer_id, full_name, email, phone,
         delivery_address, delivery_city, delivery_state,
         delivery_postal_code, delivery_country, created_at`,
      [fullName, email, phone, passwordHash],
    );

    const customer = result.rows[0];
    const { token, refreshToken } = await issueAuthTokens({
      subjectType: "customer",
      subjectId: customer.customer_id,
      accessPayload: {
        customer_id: customer.customer_id,
        token_type: "customer",
      },
    });

    return res.status(201).json({
      success: true,
      message: "Customer account created successfully.",
      token,
      refreshToken,
      customer,
    });
  } catch (error) {
    console.error("Customer Registration Error:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Email or mobile number is already registered.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to register customer.",
    });
  }
};

// CUSTOMER LOGIN
export const loginCustomer = async (req, res) => {
  try {
    const { identifier, password } = req.body || {};

    if (
      typeof identifier !== "string" ||
      typeof password !== "string" ||
      !identifier.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email/mobile number and password are required.",
      });
    }

    const trimmedIdentifier = identifier.trim();
    const isEmail = trimmedIdentifier.includes("@");

    const normalizedIdentifier = isEmail
      ? trimmedIdentifier.toLowerCase()
      : trimmedIdentifier.replace(/[^\d+]/g, "");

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
         password_hash,
         is_active
       FROM customers
       WHERE ($1 = TRUE AND LOWER(email) = $2)
          OR ($1 = FALSE AND phone = $2)
       LIMIT 1`,
      [isEmail, normalizedIdentifier],
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid email/mobile number or password.",
      });
    }

    const customer = result.rows[0];

    const isPasswordValid = await bcrypt.compare(
      password,
      customer.password_hash,
    );

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email/mobile number or password.",
      });
    }

    if (!customer.is_active) {
      return res.status(403).json({
        success: false,
        message: "Your customer account is inactive.",
      });
    }

    await pool.query(
      `UPDATE customers
       SET last_login = NOW(), updated_at = NOW()
       WHERE customer_id = $1`,
      [customer.customer_id],
    );

    const { token, refreshToken } = await issueAuthTokens({
      subjectType: "customer",
      subjectId: customer.customer_id,
      accessPayload: {
        customer_id: customer.customer_id,
        token_type: "customer",
      },
    });

    const safeCustomer = {
      customer_id: customer.customer_id,
      full_name: customer.full_name,
      email: customer.email,
      phone: customer.phone,
      delivery_address: customer.delivery_address || null,
      delivery_city: customer.delivery_city || null,
      delivery_state: customer.delivery_state || null,
      delivery_postal_code: customer.delivery_postal_code || null,
      delivery_country: customer.delivery_country || null,
    };

    return res.status(200).json({
      success: true,
      message: "Customer login successful.",
      token,
      refreshToken,
      customer: safeCustomer,
    });
  } catch (error) {
    console.error("Customer Login Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to login customer.",
    });
  }
};

// CUSTOMER FORGOT PASSWORD - REQUEST OTP
export const requestCustomerPasswordResetOtp = async (req, res) => {
  let client;
  let customerId = null;

  const genericResponse = {
    success: true,
    message:
      "If an account exists with this email, a password reset OTP will be sent.",
  };

  try {
    const email = req.body.email?.trim().toLowerCase();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    client = await pool.connect();

    await client.query("BEGIN");

    // Find an active customer using the registered email.
    const customerResult = await client.query(
      `SELECT customer_id, email
       FROM customers
       WHERE LOWER(email) = $1
         AND is_active = TRUE
       LIMIT 1
       FOR UPDATE`,
      [email],
    );

    // Do not reveal whether the customer exists.
    if (customerResult.rows.length === 0) {
      await client.query("COMMIT");
      return res.status(200).json(genericResponse);
    }

    const customer = customerResult.rows[0];
    customerId = customer.customer_id;

    // Allow only one OTP request per minute.
    const recentRequest = await client.query(
      `SELECT reset_id
       FROM customer_password_reset_otps
       WHERE customer_id = $1
         AND created_at > NOW() - INTERVAL '1 minute'
       LIMIT 1`,
      [customerId],
    );

    if (recentRequest.rows.length > 0) {
      await client.query("COMMIT");
      return res.status(200).json(genericResponse);
    }

    // Maximum 3 OTP requests within one hour.
    const hourlyRequests = await client.query(
      `SELECT COUNT(*)::INTEGER AS request_count
       FROM customer_password_reset_otps
       WHERE customer_id = $1
         AND created_at > NOW() - INTERVAL '1 hour'`,
      [customerId],
    );

    if (hourlyRequests.rows[0].request_count >= 3) {
      await client.query("COMMIT");
      return res.status(200).json(genericResponse);
    }

    // Generate a cryptographically secure 6-digit OTP.
    const otp = String(randomInt(100000, 1000000));

    // Hash the OTP before storing it.
    const otpHash = await bcrypt.hash(otp, 10);

    // Invalidate any previously active OTPs.
    await client.query(
      `UPDATE customer_password_reset_otps
       SET is_used = TRUE
       WHERE customer_id = $1
         AND is_used = FALSE`,
      [customerId],
    );

    // Store the new OTP with a 10-minute expiry.
    await client.query(
      `INSERT INTO customer_password_reset_otps
       (customer_id, otp_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '10 minutes')`,
      [customerId, otpHash],
    );

    await client.query("COMMIT");

    // Send the OTP through Google Apps Script.
    try {
      await sendPasswordResetOtp(customer.email, otp);
    } catch (emailError) {
      console.error(
        "Customer password reset email delivery failed:",
        emailError.message,
      );

      // Invalidate the OTP if email delivery fails.
      await pool.query(
        `UPDATE customer_password_reset_otps
         SET is_used = TRUE
         WHERE customer_id = $1
           AND is_used = FALSE`,
        [customerId],
      );

      return res.status(503).json({
        success: false,
        message:
          "Unable to send the password reset email. Please try again later.",
      });
    }

    return res.status(200).json(genericResponse);
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error(
          "OTP transaction rollback failed:",
          rollbackError.message,
        );
      }
    }

    console.error("Customer Password Reset OTP Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to process your password reset request.",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
};

// CUSTOMER FORGOT PASSWORD - VERIFY OTP
export const verifyCustomerPasswordResetOtp = async (req, res) => {
  let client;

  try {
    const email = req.body.email?.trim().toLowerCase();
    const otp = String(req.body.otp || "").trim();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 6-digit OTP.",
      });
    }

    client = await pool.connect();
    await client.query("BEGIN");

    const customerResult = await client.query(
      `SELECT customer_id
       FROM customers
       WHERE LOWER(email) = $1
         AND is_active = TRUE
       LIMIT 1`,
      [email],
    );

    if (customerResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        success: false,
        message: "Invalid or expired OTP.",
      });
    }

    const customerId = customerResult.rows[0].customer_id;

    const otpResult = await client.query(
      `SELECT reset_id, otp_hash, attempts, expires_at
       FROM customer_password_reset_otps
       WHERE customer_id = $1
         AND is_used = FALSE
       ORDER BY created_at DESC
       LIMIT 1
       FOR UPDATE`,
      [customerId],
    );

    if (otpResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        success: false,
        message: "Invalid or expired OTP.",
      });
    }

    const resetRecord = otpResult.rows[0];

    if (new Date(resetRecord.expires_at) <= new Date()) {
      await client.query(
        `UPDATE customer_password_reset_otps
         SET is_used = TRUE
         WHERE reset_id = $1`,
        [resetRecord.reset_id],
      );

      await client.query("COMMIT");

      return res.status(400).json({
        success: false,
        message: "Invalid or expired OTP.",
      });
    }

    if (resetRecord.attempts >= 5) {
      await client.query(
        `UPDATE customer_password_reset_otps
         SET is_used = TRUE
         WHERE reset_id = $1`,
        [resetRecord.reset_id],
      );

      await client.query("COMMIT");

      return res.status(429).json({
        success: false,
        message: "Too many incorrect attempts. Please request a new OTP.",
      });
    }

    const isOtpValid = await bcrypt.compare(otp, resetRecord.otp_hash);

    if (!isOtpValid) {
      const updatedAttempts = resetRecord.attempts + 1;

      await client.query(
        `UPDATE customer_password_reset_otps
         SET attempts = $1,
             is_used = CASE WHEN $1 >= 5 THEN TRUE ELSE is_used END
         WHERE reset_id = $2`,
        [updatedAttempts, resetRecord.reset_id],
      );

      await client.query("COMMIT");

      return res.status(400).json({
        success: false,
        message:
          updatedAttempts >= 5
            ? "Too many incorrect attempts. Please request a new OTP."
            : "Invalid or expired OTP.",
      });
    }

    // Generate a cryptographically secure, temporary reset token.
    const resetToken = randomBytes(32).toString("hex");

    // Store only its SHA-256 hash in the database.
    const resetTokenHash = createHash("sha256")
      .update(resetToken)
      .digest("hex");

    await client.query(
      `UPDATE customer_password_reset_otps
       SET is_used = TRUE,
           reset_token_hash = $1,
           reset_token_expires_at = NOW() + INTERVAL '10 minutes'
       WHERE reset_id = $2`,
      [resetTokenHash, resetRecord.reset_id],
    );

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: "OTP verified successfully.",
      resetToken,
    });
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error(
          "OTP verification rollback failed:",
          rollbackError.message,
        );
      }
    }

    console.error("Customer OTP Verification Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to verify OTP.",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
};


// CUSTOMER FORGOT PASSWORD - RESET PASSWORD
export const resetCustomerPassword = async (req, res) => {
  let client;

  try {
    const { resetToken, newPassword } = req.body;

    // Validate reset token.
    if (
      !resetToken ||
      typeof resetToken !== "string" ||
      !/^[a-f0-9]{64}$/i.test(resetToken)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired password reset session.",
      });
    }

    // Validate new password.
    if (
      !newPassword ||
      typeof newPassword !== "string" ||
      newPassword.length < 8
    ) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters.",
      });
    }

    // Hash the reset token to compare with the database.
    const resetTokenHash = createHash("sha256")
      .update(resetToken)
      .digest("hex");

    // Hash the new password.
    const newPasswordHash = await bcrypt.hash(newPassword, 12);

    client = await pool.connect();

    await client.query("BEGIN");

    // Find and lock the valid reset-token record.
    const tokenResult = await client.query(
      `SELECT reset_id, customer_id
       FROM customer_password_reset_otps
       WHERE reset_token_hash = $1
         AND reset_token_expires_at > NOW()
       LIMIT 1
       FOR UPDATE`,
      [resetTokenHash]
    );

    if (tokenResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        success: false,
        message: "Invalid or expired password reset session.",
      });
    }

    const resetRecord = tokenResult.rows[0];

    // Update the customer's password and invalidate existing sessions.
    const customerUpdate = await client.query(
      `UPDATE customers
       SET password_hash = $1,
           password_changed_at = NOW(),
           updated_at = NOW()
       WHERE customer_id = $2
         AND is_active = TRUE
       RETURNING customer_id`,
      [newPasswordHash, resetRecord.customer_id]
    );

    if (customerUpdate.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        success: false,
        message: "Unable to reset password for this account.",
      });
    }

    // Consume all outstanding OTPs and reset tokens for this customer.
    await client.query(
      `UPDATE customer_password_reset_otps
       SET is_used = TRUE,
           reset_token_hash = NULL,
           reset_token_expires_at = NULL
       WHERE customer_id = $1`,
      [resetRecord.customer_id]
    );

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: "Your password has been reset successfully. Please login with your new password.",
    });
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error(
          "Password reset rollback failed:",
          rollbackError.message
        );
      }
    }

    console.error("Customer Password Reset Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to reset your password.",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
};


// CUSTOMER - UPDATE SAVED DELIVERY ADDRESS
export const updateCustomerDeliveryAddress = async (req, res) => {
  try {
    const customerId = req.customer?.customer_id;

    const {
      deliveryAddress,
      deliveryCity,
      deliveryState,
      deliveryPostalCode,
      deliveryCountry,
    } = req.body;

    // Validate required address fields
    if (
      !deliveryAddress?.trim() ||
      !deliveryCity?.trim() ||
      !deliveryState?.trim() ||
      !deliveryPostalCode?.trim() ||
      !deliveryCountry?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please complete all delivery address fields.",
      });
    }

    // Update the authenticated customer's saved address
    const result = await pool.query(
      `UPDATE customers
       SET
         delivery_address = $1,
         delivery_city = $2,
         delivery_state = $3,
         delivery_postal_code = $4,
         delivery_country = $5,
         updated_at = NOW()
       WHERE customer_id = $6
         AND is_active = TRUE
       RETURNING
         customer_id,
         full_name,
         email,
         phone,
         delivery_address,
         delivery_city,
         delivery_state,
         delivery_postal_code,
         delivery_country`,
      [
        deliveryAddress.trim(),
        deliveryCity.trim(),
        deliveryState.trim(),
        deliveryPostalCode.trim(),
        deliveryCountry.trim(),
        customerId,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Customer account not found or inactive.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Delivery address updated successfully.",
      customer: result.rows[0],
    });
  } catch (error) {
    console.error("Update Customer Delivery Address Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update delivery address.",
    });
  }
};

export const refreshCustomerToken = async (req, res) => {
  try {
    const rawRefreshToken = req.body?.refreshToken;
    const { subjectId, iat } = await verifyAndRotateRefreshToken(
      rawRefreshToken,
      "customer"
    );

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
      [subjectId]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Customer account not found.",
      });
    }

    const customer = result.rows[0];
    if (!customer.is_active) {
      await revokeAllSubjectRefreshTokens("customer", customer.customer_id);
      return res.status(403).json({
        success: false,
        message: "Customer account is inactive.",
      });
    }

    if (
      customer.password_changed_at &&
      iat &&
      iat * 1000 < new Date(customer.password_changed_at).getTime() - 1000
    ) {
      await revokeAllSubjectRefreshTokens("customer", customer.customer_id);
      return res.status(401).json({
        success: false,
        message: "Session expired after password reset. Please log in again.",
      });
    }

    const { token, refreshToken } = await issueAuthTokens({
      subjectType: "customer",
      subjectId: customer.customer_id,
      accessPayload: {
        customer_id: customer.customer_id,
        token_type: "customer",
      },
    });

    const safeCustomer = {
      customer_id: customer.customer_id,
      full_name: customer.full_name,
      email: customer.email,
      phone: customer.phone,
      delivery_address: customer.delivery_address || null,
      delivery_city: customer.delivery_city || null,
      delivery_state: customer.delivery_state || null,
      delivery_postal_code: customer.delivery_postal_code || null,
      delivery_country: customer.delivery_country || null,
    };

    return res.status(200).json({
      success: true,
      token,
      refreshToken,
      customer: safeCustomer,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    console.error("Refresh Customer Token Error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to refresh customer session.",
    });
  }
};

export const logoutCustomer = async (req, res) => {
  try {
    await revokeRefreshToken(req.body?.refreshToken);
    return res.status(200).json({ success: true });
  } catch {
    return res.status(200).json({ success: true });
  }
};
