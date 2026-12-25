import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import pool from "../config/db.js";
import supabase from "../config/supabase.js";
import { ensureStoreSuspendedStatus } from "./adminController.js";
import {
  sanitizeAndModerateUpload,
  recordModerationLog,
} from "../services/imageModerationService.js";
import {
  issueRegistrationOtp,
  verifyRegistrationOtp,
} from "../services/registrationOtpService.js";
import {
  getVapidPublicKey,
  removeUserPushSubscription,
  saveUserPushSubscription,
} from "../services/pushNotificationService.js";
import { ensureUserSubscription } from "../services/subscriptionService.js";

const BUCKET_NAME = "profile-pictures";

// Generate the public URL from the stored Supabase path
const getProfilePictureUrl = (path) => {
  if (!path) return null;

  const { data } = supabase.storage.from(BUCKET_NAME).getPublicUrl(path);

  return data.publicUrl;
};

// Validate actual image file signatures
const validateImageBuffer = (file) => {
  const buffer = file.buffer;

  if (!buffer || buffer.length < 12) return false;

  if (
    file.mimetype === "image/jpeg" &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return true;
  }

  if (
    file.mimetype === "image/png" &&
    buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  ) {
    return true;
  }

  if (
    file.mimetype === "image/webp" &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return true;
  }

  return false;
};

/*
========================================
GET LOGGED-IN USER PROFILE
========================================
*/
const getProfile = async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT
        user_id,
        full_name,
        email,
        phone,
        country,
        state,
        city,
        business_category,
        date_of_birth,
        gender,
        role,
        is_active,
        created_at,
        last_login,
        profile_picture_path
      FROM users
      WHERE user_id = $1
      `,
      [req.user.user_id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const user = result.rows[0];

    return res.json({
      success: true,
      user: {
        ...user,
        profile_picture_url: getProfilePictureUrl(user.profile_picture_path),
      },
    });
  } catch (error) {
    console.error("Get Profile Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

/*
========================================
UPDATE LOGGED-IN USER PROFILE
========================================
*/
const updateProfile = async (req, res) => {
  try {
    const { full_name, phone, date_of_birth, gender } = req.body;

    if (!full_name || !full_name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Full name is required.",
      });
    }

    let normalizedDob = null;
    if (date_of_birth !== undefined && date_of_birth !== null && String(date_of_birth).trim() !== "") {
      const dobStr = String(date_of_birth).trim();
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dobStr);
      const parsedDob = match ? new Date(`${dobStr}T00:00:00Z`) : null;
      if (
        !match ||
        !parsedDob ||
        Number.isNaN(parsedDob.getTime()) ||
        parsedDob.getUTCFullYear() !== Number(match[1]) ||
        parsedDob.getUTCMonth() + 1 !== Number(match[2]) ||
        parsedDob.getUTCDate() !== Number(match[3])
      ) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid date of birth (YYYY-MM-DD).",
        });
      }
      normalizedDob = dobStr;
    }

    const result = await pool.query(
      `
      UPDATE users
      SET
        full_name = $1,
        phone = $2,
        date_of_birth = $3,
        gender = $4,
        updated_at = NOW()
      WHERE user_id = $5
      RETURNING
        user_id,
        full_name,
        email,
        phone,
        country,
        state,
        city,
        business_category,
        date_of_birth,
        gender,
        role,
        is_active,
        created_at,
        last_login,
        profile_picture_path
      `,
      [
        full_name.trim(),
        phone || null,
        normalizedDob,
        gender || null,
        req.user.user_id,
      ],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const user = result.rows[0];

    return res.json({
      success: true,
      message: "Profile updated successfully.",
      user: {
        ...user,
        profile_picture_url: getProfilePictureUrl(user.profile_picture_path),
      },
    });
  } catch (error) {
    console.error("Update Profile Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

/*
========================================
UPLOAD PROFILE PICTURE
POST /api/users/profile-picture
========================================
*/
const uploadProfilePicture = async (req, res) => {
  let uploadedPath = null;

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select an image.",
      });
    }

    if (!validateImageBuffer(req.file)) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid image file. Please upload a valid JPG, PNG or WEBP image.",
      });
    }

    const userId = req.user.user_id;

    const { sanitized, moderation } = await sanitizeAndModerateUpload(
      req.file.buffer,
      {
        uploadType: "profile_picture",
        userId,
        maxWidth: 800,
        maxHeight: 800,
      },
    );

    uploadedPath = `${userId}/${randomUUID()}.${sanitized.extension}`;

    // Upload the sanitized image to Supabase Storage
    const { error: uploadError } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(uploadedPath, sanitized.buffer, {
        contentType: sanitized.mimeType,
        upsert: false,
      });

    if (uploadError) {
      console.error("Supabase Upload Error:", uploadError);
      throw uploadError;
    }

    // Get the user's previous image path
    const previousResult = await pool.query(
      `
      SELECT profile_picture_path
      FROM users
      WHERE user_id = $1
      `,
      [userId],
    );

    if (previousResult.rows.length === 0) {
      await supabase.storage.from(BUCKET_NAME).remove([uploadedPath]);

      uploadedPath = null;

      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const previousPath = previousResult.rows[0].profile_picture_path;

    // Save the new image path in the database
    try {
      await pool.query(
        `
        UPDATE users
        SET
          profile_picture_path = $1,
          updated_at = NOW()
        WHERE user_id = $2
        `,
        [uploadedPath, userId],
      );
    } catch (dbError) {
      await supabase.storage.from(BUCKET_NAME).remove([uploadedPath]);

      uploadedPath = null;

      throw dbError;
    }

    // Remove the previous image after successfully saving the new one
    if (previousPath && previousPath !== uploadedPath) {
      const { error: removeError } = await supabase.storage
        .from(BUCKET_NAME)
        .remove([previousPath]);

      if (removeError) {
        console.error("Previous image cleanup error:", removeError);
      }
    }

    const pictureUrl = getProfilePictureUrl(uploadedPath);

    await recordModerationLog({
      userId,
      uploadType: "profile_picture",
      bucketName: BUCKET_NAME,
      storagePath: uploadedPath,
      imageUrl: pictureUrl,
      status: moderation.status,
      provider: moderation.provider,
      category: moderation.category,
      reason: moderation.reason,
    });

    return res.json({
      success: true,
      message: "Profile picture uploaded successfully.",
      profile_picture_path: uploadedPath,
      profile_picture_url: pictureUrl,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    console.error("Upload Profile Picture Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to upload profile picture.",
    });
  }
};

/*
========================================
REMOVE PROFILE PICTURE
DELETE /api/users/profile-picture
========================================
*/
const removeProfilePicture = async (req, res) => {
  try {
    const userId = req.user.user_id;

    const result = await pool.query(
      `
      SELECT profile_picture_path
      FROM users
      WHERE user_id = $1
      `,
      [userId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const imagePath = result.rows[0].profile_picture_path;

    if (!imagePath) {
      return res.json({
        success: true,
        message: "No profile picture to remove.",
      });
    }

    // Clear the user's image path in the database
    await pool.query(
      `
      UPDATE users
      SET
        profile_picture_path = NULL,
        updated_at = NOW()
      WHERE user_id = $1
      `,
      [userId],
    );

    // Remove only the image belonging to this user
    const expectedPrefix = `${userId}/`;

    if (imagePath.startsWith(expectedPrefix)) {
      const { error: removeError } = await supabase.storage
        .from(BUCKET_NAME)
        .remove([imagePath]);

      if (removeError) {
        console.error("Supabase Remove Error:", removeError);
      }
    }

    return res.json({
      success: true,
      message: "Profile picture removed successfully.",
      profile_picture_path: null,
      profile_picture_url: null,
    });
  } catch (error) {
    console.error("Remove Profile Picture Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to remove profile picture.",
    });
  }
};


const deleteAccount = async (req, res) => {
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    const userId = req.user.user_id;
    const { currentPassword } = req.body;

    // 1. Validate password input
    if (!currentPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password is required.",
      });
    }

    await client.query("BEGIN");
    transactionStarted = true;

    // 2. Get the user's password hash and profile picture path
    const userResult = await client.query(
      `SELECT password_hash, profile_picture_path
       FROM public.users
       WHERE user_id = $1
         AND is_active = TRUE
       FOR UPDATE`,
      [userId]
    );

    if (userResult.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(404).json({
        success: false,
        message: "User account not found.",
      });
    }

    const user = userResult.rows[0];

    // 3. Verify current password
    const isPasswordValid = await bcrypt.compare(
      currentPassword,
      user.password_hash
    );

    if (!isPasswordValid) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(401).json({
        success: false,
        message: "Incorrect current password.",
      });
    }

    // 4. Collect all storage paths to delete (avatar, store logos, store banners, product images)
    const storageByBucket = new Map();
    const queueStoragePath = (bucket, storagePath) => {
      if (!storagePath) return;
      const targetBucket = bucket || BUCKET_NAME;
      if (!storageByBucket.has(targetBucket)) {
        storageByBucket.set(targetBucket, new Set());
      }
      storageByBucket.get(targetBucket).add(storagePath);
    };

    await ensureStoreSuspendedStatus();

    if (user.profile_picture_path) {
      queueStoragePath(BUCKET_NAME, user.profile_picture_path);
    }

    const storeMediaRes = await client.query(
      `SELECT s.store_id, s.logo_path, ss.banner_image_path
       FROM public.stores s
       LEFT JOIN public.store_settings ss ON ss.store_id = s.store_id
       WHERE s.owner_user_id = $1`,
      [userId]
    );

    for (const row of storeMediaRes.rows) {
      if (row.logo_path) queueStoragePath("profile-pictures", row.logo_path);
      if (row.banner_image_path) {
        queueStoragePath("profile-pictures", row.banner_image_path);
      }
    }

    const productImagesRes = await client.query(
      `SELECT pi.bucket_name, pi.storage_path
       FROM public.product_images pi
       INNER JOIN public.stores s ON s.store_id = pi.store_id
       WHERE s.owner_user_id = $1`,
      [userId]
    );

    for (const img of productImagesRes.rows) {
      queueStoragePath(img.bucket_name || "product-images", img.storage_path);
    }

    // 5. Delete product_images metadata & unpublish products (preserving order items/history)
    await client.query(
      `DELETE FROM public.product_images pi
       USING public.stores s
       WHERE pi.store_id = s.store_id
         AND s.owner_user_id = $1`,
      [userId]
    );

    await client.query(
      `UPDATE public.products p
       SET status = 'Draft',
           is_available = FALSE,
           updated_at = NOW()
       FROM public.stores s
       WHERE p.store_id = s.store_id
         AND s.owner_user_id = $1`,
      [userId]
    );

    // 6. Suspend stores, clear logo/banner paths, and free up store_slug
    await client.query(
      `UPDATE public.store_settings ss
       SET banner_image_path = NULL,
           is_open = FALSE,
           updated_at = NOW()
       FROM public.stores s
       WHERE ss.store_id = s.store_id
         AND s.owner_user_id = $1`,
      [userId]
    );

    await client.query(
      `UPDATE public.stores
       SET status = 'Suspended',
           logo_path = NULL,
           store_slug = LEFT(store_slug, 60) || '-del-' || SUBSTRING(REPLACE(store_id::text, '-', ''), 1, 8),
           updated_at = NOW()
       WHERE owner_user_id = $1`,
      [userId]
    );

    // 7. Clean up password reset tokens & soft-delete/anonymize the user row
    await client.query(
      `DELETE FROM public.user_password_reset_tokens WHERE user_id = $1`,
      [userId]
    );

    await client.query(
      `UPDATE public.users
       SET is_active = FALSE,
           full_name = 'Deleted User',
           email = 'deleted-' || user_id::text || '@deleted.cartgalaxy.local',
           phone = NULL,
           country = NULL,
           state = NULL,
           city = NULL,
           business_category = NULL,
           date_of_birth = NULL,
           gender = NULL,
           profile_picture_path = NULL,
           updated_at = NOW()
       WHERE user_id = $1`,
      [userId]
    );

    await client.query("COMMIT");
    transactionStarted = false;

    // 8. Delete all collected files from Supabase Storage in batches of 100
    for (const [bucket, pathSet] of storageByBucket.entries()) {
      const paths = Array.from(pathSet);
      for (let i = 0; i < paths.length; i += 100) {
        const chunk = paths.slice(i, i + 100);
        const { error: storageError } = await supabase.storage
          .from(bucket)
          .remove(chunk);

        if (storageError) {
          console.error(
            `Account deleted, but storage cleanup failed for ${bucket}:`,
            storageError.message || storageError
          );
        }
      }
    }

    // 9. Send successful response
    return res.status(200).json({
      success: true,
      message: "Your account has been permanently deleted.",
    });

  } catch (error) {
    if (transactionStarted) {
      await client.query("ROLLBACK").catch(() => {});
    }
    console.error("Delete account error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete your account. Please try again.",
    });
  } finally {
    client.release();
  }
};


/*
========================================
SEND PASSWORD CHANGE EMAIL OTP
========================================
*/
const sendPasswordChangeOtp = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required.",
      });
    }

    if (newPassword.length < 8 || !/\d/.test(newPassword)) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 8 characters and include a number.",
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: "New password must be different from your current password.",
      });
    }

    const result = await pool.query(
      `SELECT email, password_hash
       FROM users
       WHERE user_id = $1`,
      [req.user.user_id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const user = result.rows[0];
    const isMatch = await bcrypt.compare(currentPassword, user.password_hash);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect.",
      });
    }

    const otpResult = await issueRegistrationOtp({
      email: user.email,
      accountType: "password_change",
    });

    return res.status(200).json(otpResult);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    console.error("Send Password Change OTP Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to send verification OTP.",
    });
  }
};

/*
========================================
CHANGE PASSWORD
========================================
*/
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, otp } = req.body || {};

    if (
      typeof currentPassword !== "string" ||
      typeof newPassword !== "string" ||
      !currentPassword ||
      !newPassword
    ) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required.",
      });
    }

    if (newPassword.length < 8 || !/\d/.test(newPassword)) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 8 characters and include a number.",
      });
    }

    if (!otp || !/^\d{6}$/.test(String(otp).trim())) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 6-digit email verification OTP.",
      });
    }

    const result = await pool.query(
      `
      SELECT email, password_hash
      FROM users
      WHERE user_id = $1
      `,
      [req.user.user_id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const user = result.rows[0];

    const isMatch = await bcrypt.compare(currentPassword, user.password_hash);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect.",
      });
    }

    const otpCheck = await verifyRegistrationOtp({
      email: user.email,
      accountType: "password_change",
      otp,
    });

    if (!otpCheck.valid) {
      return res.status(otpCheck.statusCode || 400).json({
        success: false,
        message: otpCheck.message,
      });
    }

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect.",
      });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await pool.query(
      `
      UPDATE users
      SET
        password_hash = $1,
        password_changed_at = NOW(),
        updated_at = NOW()
      WHERE user_id = $2
      `,
      [passwordHash, req.user.user_id],
    );

    const newToken = process.env.JWT_SECRET
      ? jwt.sign(
          {
            user_id: req.user.user_id,
            email: req.user.email,
            role: req.user.role,
          },
          process.env.JWT_SECRET,
          { expiresIn: "7d" }
        )
      : undefined;

    return res.json({
      success: true,
      message: "Password updated successfully.",
      ...(newToken ? { token: newToken } : {}),
    });
  } catch (error) {
    console.error("Change Password Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

let accentConstraintReady = false;

async function ensureAccentColorConstraint() {
  if (accentConstraintReady) return;

  const constraintsRes = await pool.query(`
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'user_preferences'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%accent_color%'
  `);

  for (const row of constraintsRes.rows) {
    const safeName = String(row.conname).replace(/"/g, '""');
    await pool.query(
      `ALTER TABLE public.user_preferences DROP CONSTRAINT IF EXISTS "${safeName}"`
    );
  }

  await pool.query(`
    ALTER TABLE public.user_preferences
      ADD CONSTRAINT user_preferences_accent_color_check
      CHECK (accent_color IN ('Pink', 'Green', 'Violet', 'Slate', 'Blue', 'Purple', 'Orange'))
  `);

  await pool.query(`
    ALTER TABLE public.user_preferences
      ALTER COLUMN accent_color SET DEFAULT 'Violet'
  `);

  accentConstraintReady = true;
}

// Get user preferences
export const getUserPreferences = async (req, res) => {
  try {
    await ensureAccentColorConstraint();
    const userId = req.user.user_id;

    const result = await pool.query(
      `SELECT
        theme_mode,
        accent_color,
        language,
        email_notifications,
        push_notifications,
        marketing_notifications
       FROM public.user_preferences
       WHERE user_id = $1`,
      [userId],
    );

    // Create default preferences if this user has none
    if (result.rows.length === 0) {
      const insertResult = await pool.query(
        `INSERT INTO public.user_preferences (user_id)
         VALUES ($1)
         RETURNING
           theme_mode,
           accent_color,
           language,
           email_notifications,
           push_notifications,
           marketing_notifications`,
        [userId],
      );

      return res.status(200).json({
        success: true,
        preferences: insertResult.rows[0],
      });
    }

    return res.status(200).json({
      success: true,
      preferences: result.rows[0],
    });
  } catch (error) {
    console.error("Get user preferences error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch user preferences.",
    });
  }
};

// Update user preferences
export const updateUserPreferences = async (req, res) => {
  try {
    await ensureAccentColorConstraint();
    const userId = req.user.user_id;

    const {
      theme_mode,
      accent_color,
      language,
      email_notifications,
      push_notifications,
      marketing_notifications,
    } = req.body || {};

    const allowedAccents = ["Violet", "Pink", "Green", "Slate"];
    if (accent_color !== undefined && !allowedAccents.includes(accent_color)) {
      return res.status(400).json({
        success: false,
        message: "Invalid accent color.",
      });
    }

    const allowedThemes = ["light", "dark", "system"];
    if (theme_mode !== undefined && !allowedThemes.includes(theme_mode)) {
      return res.status(400).json({
        success: false,
        message: "Invalid theme mode.",
      });
    }

    const boolFlags = [
      ["email_notifications", email_notifications],
      ["push_notifications", push_notifications],
      ["marketing_notifications", marketing_notifications],
    ];
    for (const [name, val] of boolFlags) {
      if (val !== undefined && typeof val !== "boolean") {
        return res.status(400).json({
          success: false,
          message: `${name} must be a boolean.`,
        });
      }
    }

    const result = await pool.query(
      `INSERT INTO public.user_preferences (
        user_id,
        theme_mode,
        accent_color,
        language,
        email_notifications,
        push_notifications,
        marketing_notifications,
        updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())

      ON CONFLICT (user_id)
      DO UPDATE SET
        theme_mode = COALESCE($8, public.user_preferences.theme_mode),
        accent_color = COALESCE($9, public.user_preferences.accent_color),
        language = COALESCE($10, public.user_preferences.language),
        email_notifications = COALESCE($11, public.user_preferences.email_notifications),
        push_notifications = COALESCE($12, public.user_preferences.push_notifications),
        marketing_notifications = COALESCE($13, public.user_preferences.marketing_notifications),
        updated_at = NOW()

      RETURNING
        theme_mode,
        accent_color,
        language,
        email_notifications,
        push_notifications,
        marketing_notifications`,
      [
        userId,
        theme_mode ?? "system",
        accent_color ?? "Violet",
        language ?? "English",
        email_notifications ?? true,
        push_notifications ?? true,
        marketing_notifications ?? false,
        theme_mode ?? null,
        accent_color ?? null,
        language ?? null,
        email_notifications ?? null,
        push_notifications ?? null,
        marketing_notifications ?? null,
      ],
    );

    return res.status(200).json({
      success: true,
      message: "Preferences updated successfully.",
      preferences: result.rows[0],
    });
  } catch (error) {
    console.error("Update user preferences error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update user preferences.",
    });
  }
};

const getPushVapidPublicKey = async (req, res) => {
  return res.status(200).json({
    success: true,
    publicKey: getVapidPublicKey(),
  });
};

const subscribePushNotifications = async (req, res) => {
  try {
    const subscription = await ensureUserSubscription(req.user.user_id);
    if (!subscription.hasPushNotifications) {
      return res.status(403).json({
        success: false,
        locked: true,
        message:
          "Push notifications are available on Paid Plans only. Upgrade in Subscriptions to enable real-time alerts.",
      });
    }

    await saveUserPushSubscription(
      req.user.user_id,
      req.body?.subscription,
      req.headers["user-agent"] || ""
    );

    return res.status(200).json({
      success: true,
      message: "Push notifications enabled on this device.",
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    console.error("Subscribe Push Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to enable push notifications.",
    });
  }
};

const unsubscribePushNotifications = async (req, res) => {
  try {
    await removeUserPushSubscription(
      req.user.user_id,
      req.body?.endpoint || null
    );

    return res.status(200).json({
      success: true,
      message: "Push notifications disabled on this device.",
    });
  } catch (error) {
    console.error("Unsubscribe Push Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to disable push notifications.",
    });
  }
};

export {
  getProfile,
  updateProfile,
  sendPasswordChangeOtp,
  changePassword,
  uploadProfilePicture,
  removeProfilePicture,
  deleteAccount,
  getPushVapidPublicKey,
  subscribePushNotifications,
  unsubscribePushNotifications,
};
