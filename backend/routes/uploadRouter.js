import express from "express";
import { randomUUID } from "node:crypto";

import upload from "../middleware/uploadMiddleware.js";
import authMiddleware from "../middleware/authMiddleware.js";
import pool from "../config/db.js";
import supabase from "../config/supabase.js";
import {
  sanitizeAndModerateUpload,
  recordModerationLog,
} from "../services/imageModerationService.js";

const router = express.Router();

// Existing generic upload route — retained to avoid changing its current behavior.
router.post("/", authMiddleware, upload.single("file"), (req, res) => {
  if (!req.file) {
    return res.status(422).json({
      success: false,
      message: "No file uploaded",
    });
  }

  res.status(201).json({
    success: true,
    data: {
      url: req.file.path,
    },
  });
});

// Store logo and banner upload route.
router.post(
  "/stores/:storeId/:imageType",
  authMiddleware,
  upload.single("file"),
  async (req, res) => {
    try {
      const { storeId, imageType } = req.params;

      // Allow only logo or banner uploads.
      if (!["logo", "banner"].includes(imageType)) {
        return res.status(400).json({
          success: false,
          message: "Image type must be logo or banner.",
        });
      }

      if (!req.file) {
        return res.status(422).json({
          success: false,
          message: "Please select an image to upload.",
        });
      }

      // Verify that the logged-in user owns this store.
      const storeResult = await pool.query(
        `SELECT store_id
         FROM stores
         WHERE store_id = $1
           AND owner_user_id = $2
         LIMIT 1`,
        [storeId, req.user.user_id],
      );

      if (storeResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message:
            "Store not found or you do not have permission to update it.",
        });
      }

      const uploadType = imageType === "logo" ? "store_logo" : "store_banner";

      const { sanitized, moderation } = await sanitizeAndModerateUpload(
        req.file.buffer,
        {
          uploadType,
          userId: req.user.user_id,
          storeId,
          maxWidth: imageType === "logo" ? 1024 : 1920,
          maxHeight: imageType === "logo" ? 1024 : 1080,
        },
      );

      const bucketName = "profile-pictures";

      const folder = imageType === "logo" ? "stores/logos" : "stores/banners";

      const storagePath = `${folder}/${storeId}/${randomUUID()}.${sanitized.extension}`;

      // Upload the sanitized image to Supabase Storage.
      const { error: uploadError } = await supabase.storage
        .from(bucketName)
        .upload(storagePath, sanitized.buffer, {
          contentType: sanitized.mimeType,
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        console.error("Store image upload error:", uploadError);

        return res.status(500).json({
          success: false,
          message: "Unable to upload store image.",
        });
      }

      // Save the uploaded image path in PostgreSQL.
let updateResult;

if (imageType === "logo") {
  updateResult = await pool.query(
    `UPDATE stores
     SET logo_path = $1
     WHERE store_id = $2
       AND owner_user_id = $3
     RETURNING store_id`,
    [storagePath, storeId, req.user.user_id]
  );
} else {
  updateResult = await pool.query(
    `UPDATE store_settings ss
     SET banner_image_path = $1
     FROM stores s
     WHERE ss.store_id = s.store_id
       AND s.store_id = $2
       AND s.owner_user_id = $3
     RETURNING ss.store_id`,
    [storagePath, storeId, req.user.user_id]
  );
}

// If the database update fails, remove the newly uploaded image.
if (updateResult.rows.length === 0) {
  await supabase.storage
    .from(bucketName)
    .remove([storagePath]);

  return res.status(404).json({
    success: false,
    message: "Unable to save image path. Store or settings not found.",
  });
}

      const { data: publicUrlData } = supabase.storage
        .from(bucketName)
        .getPublicUrl(storagePath);

      await recordModerationLog({
        userId: req.user.user_id,
        storeId,
        uploadType,
        bucketName,
        storagePath,
        imageUrl: publicUrlData.publicUrl,
        status: moderation.status,
        provider: moderation.provider,
        category: moderation.category,
        reason: moderation.reason,
      });

      return res.status(201).json({
        success: true,
        message: "Store image uploaded successfully.",
        data: {
          bucket: bucketName,
          storage_path: storagePath,
          url: publicUrlData.publicUrl,
        },
      });
    } catch (error) {
      if (error.statusCode) {
        return res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });
      }

      console.error("Store image upload error:", error);

      return res.status(500).json({
        success: false,
        message: "Something went wrong while uploading the store image.",
      });
    }
  },
);

export default router;
