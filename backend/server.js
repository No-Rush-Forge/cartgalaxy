import "dotenv/config";

import express from "express";
import cors from "cors";
import multer from "multer";

import pool from "./config/db.js";
import authRoutes from "./routes/authRouter.js";
import adminRoutes from "./routes/adminRouter.js";
import userRoutes from "./routes/userRouter.js";
import storeRoutes from "./routes/storeRouter.js";
import productRoutes from "./routes/productRouter.js";
import uploadRouter from "./routes/uploadRouter.js";
import customerAuthRoutes from "./routes/customerAuthRouter.js";
import cartRoutes from "./routes/cartRouter.js";
import orderRoutes from "./routes/orderRouter.js";
import customerOrderRoutes from "./routes/customerOrderRouter.js";
import subscriptionRoutes from "./routes/subscriptionRouter.js";
import analyticsRoutes from "./routes/analyticsRouter.js";

const app = express();
app.set("trust proxy", 1);

// Warm up database connection without blocking HTTP server startup
pool
  .query("SELECT NOW()")
  .then(() => {
    console.log("✅ Connected to Supabase Database");
  })
  .catch((err) => {
    console.error("❌ Database Connection Failed");
    console.error(err.message);
  });

const ALLOWED_ORIGINS = new Set(
  [
    "https://cartgalaxy.pages.dev",
    "https://dev.cartgalaxy.pages.dev",
    "https://cartgalaxy.vercel.app",
    "https://cartgalaxy-git-main-norushforges-projects.vercel.app",
    "https://cartgalaxy-git-dev-norushforges-projects.vercel.app",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    process.env.FRONTEND_URL,
    ...(process.env.CORS_ORIGINS || "").split(","),
  ]
    .map((o) => String(o || "").trim().replace(/\/+$/, ""))
    .filter(Boolean)
);

const CLOUDFLARE_PREVIEW_REGEX = /^https:\/\/[a-z0-9-]+\.cartgalaxy\.pages\.dev$/i;

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, "");
      if (ALLOWED_ORIGINS.has(normalized) || CLOUDFLARE_PREVIEW_REGEX.test(normalized)) {
        return callback(null, true);
      }
      const err = new Error("CORS policy: Origin not allowed.");
      err.status = 403;
      return callback(err);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.use(express.json());

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "API is running",
  });
});

// Dynamic SEO Sitemap (includes all Published storefronts)
app.get("/sitemap.xml", async (req, res) => {
  try {
    const baseUrl = String(
      process.env.FRONTEND_URL || "https://cartgalaxy.vercel.app"
    ).replace(/\/+$/, "");

    const staticRoutes = [
      { path: "/", changefreq: "weekly", priority: "1.0" },
      { path: "/features", changefreq: "monthly", priority: "0.9" },
      { path: "/pricing", changefreq: "weekly", priority: "0.9" },
      { path: "/about", changefreq: "monthly", priority: "0.7" },
      { path: "/contact", changefreq: "monthly", priority: "0.7" },
      { path: "/terms", changefreq: "yearly", priority: "0.3" },
      { path: "/privacy", changefreq: "yearly", priority: "0.3" },
      { path: "/prohibited-items", changefreq: "yearly", priority: "0.3" },
    ];

    const storesRes = await pool.query(
      `SELECT store_slug, updated_at
       FROM public.stores
       WHERE status = 'Published'
         AND store_slug IS NOT NULL
       ORDER BY updated_at DESC`
    );

    const escapeXml = (str) =>
      String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");

    const urlsXml = [
      ...staticRoutes.map(
        (r) => `  <url>
    <loc>${escapeXml(`${baseUrl}${r.path}`)}</loc>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
      ),
      ...storesRes.rows.map((s) => {
        const lastmod = s.updated_at
          ? `\n    <lastmod>${new Date(s.updated_at).toISOString().split("T")[0]}</lastmod>`
          : "";
        return `  <url>
    <loc>${escapeXml(`${baseUrl}/store/${encodeURIComponent(s.store_slug)}`)}</loc>${lastmod}
    <changefreq>daily</changefreq>
    <priority>0.8</priority>
  </url>`;
      }),
    ].join("\n");

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlsXml}
</urlset>`;

    res.header("Content-Type", "application/xml");
    return res.status(200).send(xml);
  } catch (error) {
    console.error("Sitemap Generation Error:", error);
    return res.status(500).send("Unable to generate sitemap.");
  }
});

// Auth routes
app.use("/api/auth", authRoutes);

// Customer authentication routes
app.use("/api/customer-auth", customerAuthRoutes);

// Customer cart routes
app.use("/api/cart", cartRoutes);

// Customer Order Routes
app.use("/api/customer-orders", customerOrderRoutes);

// Store Owner Order Routes
app.use("/api/orders", orderRoutes);

// Admin routes
app.use("/api/admin", adminRoutes);

// User routes
app.use("/api/users", userRoutes);

// Store routes
app.use("/api/store", storeRoutes);

app.use("/api/upload", uploadRouter);

// Product routes
app.use("/api/products", productRoutes);

// Subscription routes
app.use("/api/subscriptions", subscriptionRoutes);

// Public analytics tracking route
app.use("/api/analytics", analyticsRoutes);

// Global error handler
app.use((err, req, res, next) => {
  console.error("API Error:", err);

  if (res.headersSent) {
    return next(err);
  }

  if (err?.status === 403 && err?.message?.includes("CORS")) {
    return res.status(403).json({
      success: false,
      message: "Origin not allowed.",
    });
  }

  if (err instanceof SyntaxError && err?.status === 400 && "body" in err) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON payload.",
    });
  }

  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        success: false,
        message: "Image size must not exceed 2 MB.",
      });
    }

    return res.status(400).json({
      success: false,
      message: err.message,
    });
  }

  // Handles invalid image types rejected by Multer
  if (err?.message?.includes("Only JPG, PNG and WEBP")) {
    return res.status(400).json({
      success: false,
      message: err.message,
    });
  }

  return res.status(500).json({
    success: false,
    message: "Internal server error.",
  });
});

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`❌ Port ${PORT} is already in use.`);
  } else {
    console.error("❌ HTTP Server Error:", err);
  }
});

process.on("unhandledRejection", (reason) => {
  console.error("⚠️ Unhandled Promise Rejection:", reason);
});

process.on("uncaughtException", (err) => {
  console.error("💥 Uncaught Exception:", err);
});
