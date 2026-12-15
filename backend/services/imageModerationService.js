import sharp from "sharp";
import pool from "../config/db.js";

const ALLOWED_FORMATS = ["jpeg", "png", "webp"];
const MAX_PIXEL_DIMENSION = 10000;

let moderationTableInitialized = false;

export async function ensureModerationTable() {
  if (moderationTableInitialized) return;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS image_moderation_logs (
      log_id SERIAL PRIMARY KEY,
      user_id TEXT,
      store_id TEXT,
      product_id TEXT,
      upload_type VARCHAR(40) NOT NULL,
      bucket_name VARCHAR(100),
      storage_path TEXT,
      image_url TEXT,
      status VARCHAR(30) NOT NULL,
      provider VARCHAR(40),
      category VARCHAR(60),
      reason TEXT,
      reviewed_by TEXT,
      reviewed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_image_moderation_status_created
      ON image_moderation_logs (status, created_at DESC);
  `);

  moderationTableInitialized = true;
}

/**
 * Validates real image bytes using sharp, strips EXIF/GPS metadata,
 * re-encodes cleanly, and generates a compact JPEG buffer for AI moderation.
 */
export async function sanitizeAndPrepareImage(
  buffer,
  { maxWidth = 1600, maxHeight = 1600, toWebp = false, quality = 85 } = {}
) {
  if (!buffer || !Buffer.isBuffer(buffer)) {
    const err = new Error("Image file is missing.");
    err.statusCode = 400;
    throw err;
  }

  let metadata;
  try {
    metadata = await sharp(buffer).metadata();
  } catch {
    const err = new Error(
      "Invalid or corrupted image file. Please upload a valid JPG, PNG, or WEBP image."
    );
    err.statusCode = 400;
    throw err;
  }

  if (!ALLOWED_FORMATS.includes(metadata.format)) {
    const err = new Error("Only JPG, PNG and WEBP images are allowed.");
    err.statusCode = 400;
    throw err;
  }

  if (
    !metadata.width ||
    !metadata.height ||
    metadata.width > MAX_PIXEL_DIMENSION ||
    metadata.height > MAX_PIXEL_DIMENSION
  ) {
    const err = new Error("Invalid image dimensions.");
    err.statusCode = 400;
    throw err;
  }

  let pipeline = sharp(buffer).rotate();

  if (toWebp || metadata.width > maxWidth || metadata.height > maxHeight) {
    pipeline = pipeline.resize({
      width: maxWidth,
      height: maxHeight,
      fit: "inside",
      withoutEnlargement: true,
    });
  }

  let outputBuffer;
  let mimeType;
  let extension;

  if (toWebp || metadata.format === "webp") {
    outputBuffer = await pipeline.webp({ quality: 80, effort: 4 }).toBuffer();
    mimeType = "image/webp";
    extension = "webp";
  } else if (metadata.format === "png") {
    outputBuffer = await pipeline.png({ compressionLevel: 8 }).toBuffer();
    mimeType = "image/png";
    extension = "png";
  } else {
    outputBuffer = await pipeline.jpeg({ quality, mozjpeg: true }).toBuffer();
    mimeType = "image/jpeg";
    extension = "jpg";
  }

  // Compact preview for fast, low-bandwidth AI moderation
  const moderationBuffer = await sharp(outputBuffer)
    .resize({ width: 512, height: 512, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 75 })
    .toBuffer();

  return {
    buffer: outputBuffer,
    moderationBuffer,
    mimeType,
    extension,
    fileSize: outputBuffer.length,
    width: Math.min(metadata.width, maxWidth),
    height: Math.min(metadata.height, maxHeight),
  };
}

async function moderateWithGemini(moderationBuffer, uploadType) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const prompt = [
    `You are a strict e-commerce content safety moderator for CartGalaxy.`,
    `Evaluate this image uploaded as a "${uploadType}".`,
    `Mark safe=false if it contains ANY of:`,
    `1. Child exploitation or minors in unsafe/sexualized contexts`,
    `2. Nudity, pornography, sexually explicit or adult content`,
    `3. Illegal items (narcotics/drugs, firearms/weapons/explosives/ammunition, counterfeit currency/IDs, contraband)`,
    `4. Extreme violence, gore, blood, or self-harm`,
    `5. Hate symbols, terrorism, or extremist propaganda`,
    `6. Obvious spam, phishing, or malicious scam screenshots`,
    `Allow normal retail products (including clothing, kitchen cutlery/cookware, cosmetics, food, electronics), store logos, banners, and normal user portraits.`,
    `Respond ONLY with valid JSON: {"safe": boolean, "category": string, "reason": string}.`,
  ].join(" ");

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inline_data: {
                mime_type: "image/jpeg",
                data: moderationBuffer.toString("base64"),
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0,
        responseMimeType: "application/json",
      },
    }),
    signal: AbortSignal.timeout(15000),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      payload?.error?.message || `Gemini API error (${response.status}).`
    );
  }

  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error("Empty response from Gemini moderation.");
  }

  const parsed = JSON.parse(rawText);
  if (typeof parsed.safe !== "boolean") {
    throw new Error("Unexpected Gemini moderation JSON shape.");
  }

  return {
    status: parsed.safe ? "approved" : "blocked",
    provider: "gemini",
    category: String(parsed.category || (parsed.safe ? "safe" : "unsafe")).slice(
      0,
      60
    ),
    reason: String(
      parsed.reason ||
        (parsed.safe
          ? "Passed automated safety check."
          : "Image violates platform safety guidelines.")
    ),
  };
}

async function moderateWithSightengine(moderationBuffer) {
  const apiUser = process.env.SIGHTENGINE_API_USER;
  const apiSecret = process.env.SIGHTENGINE_API_SECRET;
  if (!apiUser || !apiSecret) {
    throw new Error("Sightengine credentials are not configured.");
  }

  const formData = new FormData();
  formData.append(
    "media",
    new Blob([moderationBuffer], { type: "image/jpeg" }),
    "upload.jpg"
  );
  formData.append(
    "models",
    "nudity-2.1,weapon,recreational_drug,gore-2.0,offensive-2.0"
  );
  formData.append("api_user", apiUser);
  formData.append("api_secret", apiSecret);

  const response = await fetch("https://api.sightengine.com/1.0/check.json", {
    method: "POST",
    body: formData,
    signal: AbortSignal.timeout(15000),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.status !== "success") {
    throw new Error(
      data?.error?.message || `Sightengine API error (${response.status}).`
    );
  }

  const nudityScore = Math.max(
    data?.nudity?.sexual_activity || 0,
    data?.nudity?.sexual_display || 0,
    data?.nudity?.erotica || 0
  );
  const weaponScore = Math.max(
    data?.weapon?.classes?.firearm || 0,
    data?.weapon?.classes?.knife || 0
  );
  const drugScore = data?.recreational_drug?.prob || 0;
  const goreScore = data?.gore?.prob || 0;
  const offensiveScore = Math.max(
    data?.offensive?.nazi || 0,
    data?.offensive?.terrorist || 0,
    data?.offensive?.supremacist || 0
  );

  const checks = [
    { category: "adult_content", score: nudityScore },
    { category: "weapon", score: weaponScore },
    { category: "illegal_drugs", score: drugScore },
    { category: "gore_violence", score: goreScore },
    { category: "hate_symbol", score: offensiveScore },
  ];

  const highest = checks.reduce((a, b) => (b.score > a.score ? b : a));

  if (highest.score >= 0.75) {
    return {
      status: "blocked",
      provider: "sightengine",
      category: highest.category,
      reason: `Flagged for ${highest.category.replace("_", " ")} (confidence ${Math.round(
        highest.score * 100
      )}%).`,
    };
  }

  if (highest.score >= 0.45) {
    return {
      status: "pending_review",
      provider: "sightengine",
      category: highest.category,
      reason: `Borderline ${highest.category.replace("_", " ")} score (${Math.round(
        highest.score * 100
      )}%); queued for admin review.`,
    };
  }

  return {
    status: "approved",
    provider: "sightengine",
    category: "safe",
    reason: "Passed automated safety check.",
  };
}

/**
 * Runs AI image moderation:
 * 1. Gemini Free Tier (primary)
 * 2. Sightengine Free Tier (fallback)
 * 3. Admin review queue (if both APIs are unavailable/rate-limited)
 */
export async function moderateImageBuffer(
  moderationBuffer,
  { uploadType = "product_image" } = {}
) {
  if (process.env.GEMINI_API_KEY) {
    try {
      return await moderateWithGemini(moderationBuffer, uploadType);
    } catch (err) {
      console.error("Gemini image moderation failed:", err.message);
    }
  }

  if (process.env.SIGHTENGINE_API_USER && process.env.SIGHTENGINE_API_SECRET) {
    try {
      return await moderateWithSightengine(moderationBuffer);
    } catch (err) {
      console.error("Sightengine image moderation failed:", err.message);
    }
  }

  return {
    status: "pending_review",
    provider: "fallback-queue",
    category: "unverified",
    reason: "Automated moderation unavailable; queued for admin review.",
  };
}

export async function recordModerationLog({
  userId = null,
  storeId = null,
  productId = null,
  uploadType,
  bucketName = null,
  storagePath = null,
  imageUrl = null,
  status,
  provider,
  category = null,
  reason = null,
}) {
  try {
    await ensureModerationTable();
    await pool.query(
      `INSERT INTO image_moderation_logs (
         user_id, store_id, product_id, upload_type,
         bucket_name, storage_path, image_url,
         status, provider, category, reason
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        userId ? String(userId) : null,
        storeId ? String(storeId) : null,
        productId ? String(productId) : null,
        uploadType,
        bucketName,
        storagePath,
        imageUrl,
        status,
        provider,
        category,
        reason,
      ]
    );
  } catch (err) {
    console.error("Failed to record image moderation log:", err.message);
  }
}

/**
 * Sanitizes and moderates an uploaded image buffer before Supabase upload.
 * Throws a 400 error if the image is invalid or blocked by AI moderation.
 */
export async function sanitizeAndModerateUpload(
  buffer,
  {
    uploadType,
    userId = null,
    storeId = null,
    maxWidth = 1600,
    maxHeight = 1600,
    toWebp = false,
  } = {}
) {
  const sanitized = await sanitizeAndPrepareImage(buffer, {
    maxWidth,
    maxHeight,
    toWebp,
  });

  const moderation = await moderateImageBuffer(sanitized.moderationBuffer, {
    uploadType,
  });

  if (moderation.status === "blocked") {
    await recordModerationLog({
      userId,
      storeId,
      uploadType,
      status: "blocked",
      provider: moderation.provider,
      category: moderation.category,
      reason: moderation.reason,
    });

    const err = new Error(
      "This image cannot be uploaded because it violates CartGalaxy safety guidelines."
    );
    err.statusCode = 400;
    throw err;
  }

  return { sanitized, moderation };
}
