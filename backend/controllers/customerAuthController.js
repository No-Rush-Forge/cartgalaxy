import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pool from "../config/db.js";

// Generate customer JWT
const generateCustomerToken = (customer) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured.");
  }

  return jwt.sign(
    {
      customer_id: customer.customer_id,
      token_type: "customer",
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
};

// CUSTOMER REGISTRATION
const registerCustomer = async (req, res) => {
  try {
    let { fullName, email, phone, password } = req.body;

    fullName = fullName?.trim();
    email = email?.trim().toLowerCase() || null;
    phone = phone?.trim().replace(/[^\d+]/g, "") || null;

    // Required field validation
    if (!fullName || !password) {
      return res.status(400).json({
        success: false,
        message: "Full name and password are required.",
      });
    }

    if (!email && !phone) {
      return res.status(400).json({
        success: false,
        message: "Email or mobile number is required.",
      });
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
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

    // Check duplicate email or phone
    const existingCustomer = await pool.query(
      `
      SELECT customer_id
      FROM customers
      WHERE
        ($1::text IS NOT NULL AND LOWER(email) = $1)
        OR
        ($2::text IS NOT NULL AND phone = $2)
      `,
      [email, phone],
    );

    if (existingCustomer.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Email or mobile number is already registered.",
      });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Insert customer
    const result = await pool.query(
      `
      INSERT INTO customers (
        full_name,
        email,
        phone,
        password_hash
      )
      VALUES ($1, $2, $3, $4)
      RETURNING
        customer_id,
        full_name,
        email,
        phone,
        created_at
      `,
      [fullName, email, phone, passwordHash],
    );

    const customer = result.rows[0];

    // Generate customer token
    const token = generateCustomerToken(customer);

    return res.status(201).json({
      success: true,
      message: "Customer account created successfully.",
      token,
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
      message: "Unable to create customer account.",
    });
  }
};

// CUSTOMER LOGIN
const loginCustomer = async (req, res) => {
  try {
    let { identifier, password } = req.body;

    identifier = identifier?.trim();

    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        message: "Email/mobile number and password are required.",
      });
    }

    // Identify whether the customer entered an email or phone
    const isEmail = identifier.includes("@");

    const normalizedIdentifier = isEmail
      ? identifier.toLowerCase()
      : identifier.replace(/[^\d+]/g, "");

    // Find customer
    const result = await pool.query(
      `
      SELECT
        customer_id,
        full_name,
        email,
        phone,
        password_hash,
        is_active
      FROM customers
      WHERE
        (
          $1 = TRUE
          AND LOWER(email) = $2
        )
        OR
        (
          $1 = FALSE
          AND phone = $2
        )
      LIMIT 1
      `,
      [isEmail, normalizedIdentifier],
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid email/mobile number or password.",
      });
    }

    const customer = result.rows[0];

    // Check account status
    if (!customer.is_active) {
      return res.status(403).json({
        success: false,
        message: "Your customer account is inactive.",
      });
    }

    // Verify password
    const isMatch = await bcrypt.compare(password, customer.password_hash);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email/mobile number or password.",
      });
    }

    // Update last login
    await pool.query(
      `
      UPDATE customers
      SET last_login = NOW()
      WHERE customer_id = $1
      `,
      [customer.customer_id],
    );

    // Generate token
    const token = generateCustomerToken(customer);

    return res.status(200).json({
      success: true,
      message: "Customer login successful.",
      token,
      customer: {
        customer_id: customer.customer_id,
        full_name: customer.full_name,
        email: customer.email,
        phone: customer.phone,
      },
    });
  } catch (error) {
    console.error("Customer Login Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to login. Please try again.",
    });
  }
};

export { registerCustomer, loginCustomer };
