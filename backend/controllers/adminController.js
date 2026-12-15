import pool from "../config/db.js";
import supabase from "../config/supabase.js";
import {
  ensureModerationTable,
  moderateImageBuffer,
  sanitizeAndPrepareImage,
} from "../services/imageModerationService.js";


const getAdminUsers = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        user_id,
        full_name,
        email,
        phone,
        country,
        state,
        city,
        business_category,
        role,
        is_active,
        created_at,
        updated_at,
        last_login
      FROM users
      ORDER BY created_at DESC
    `);

    return res.status(200).json({
      success: true,
      message: "Users retrieved successfully.",
      data: result.rows,
    });
  } catch (error) {
    console.error("Get Admin Users Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve users.",
    });
  }
};

const updateUserRole = async (req, res) => {
  try {
    const { userId } = req.params;
    const { role } = req.body;

    // Validate role
    const allowedRoles = ["user", "admin"];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid role. Allowed roles are user or admin.",
      });
    }

    // Check whether user exists
    const userResult = await pool.query(
      `
      SELECT user_id, full_name, email, role
      FROM users
      WHERE user_id = $1
      `,
      [userId],
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    // Prevent admin from changing their own role
    if (req.user.user_id === userId) {
      return res.status(400).json({
        success: false,
        message: "You cannot change your own role.",
      });
    }

    // Update role
    const result = await pool.query(
      `
      UPDATE users
      SET
        role = $1,
        updated_at = NOW()
      WHERE user_id = $2
      RETURNING
        user_id,
        full_name,
        email,
        role,
        is_active,
        updated_at
      `,
      [role, userId],
    );

    return res.status(200).json({
      success: true,
      message: "User role updated successfully.",
      data: result.rows[0],
    });

  } catch (error) {
    console.error("Update User Role Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update user role.",
    });
  }
};

async function deleteFlaggedAsset(logRow) {
  if (logRow.bucket_name && logRow.storage_path) {
    await supabase.storage
      .from(logRow.bucket_name)
      .remove([logRow.storage_path])
      .catch((err) => {
        console.error("Failed to remove flagged file from storage:", err.message);
      });
  }

  if (!logRow.storage_path) return;

  if (logRow.upload_type === "profile_picture" && logRow.user_id) {
    await pool.query(
      `UPDATE users
       SET profile_picture_path = NULL, updated_at = NOW()
       WHERE user_id::text = $1 AND profile_picture_path = $2`,
      [String(logRow.user_id), logRow.storage_path]
    );
  } else if (logRow.upload_type === "store_logo" && logRow.store_id) {
    await pool.query(
      `UPDATE stores
       SET logo_path = NULL
       WHERE store_id::text = $1 AND logo_path = $2`,
      [String(logRow.store_id), logRow.storage_path]
    );
  } else if (logRow.upload_type === "store_banner" && logRow.store_id) {
    await pool.query(
      `UPDATE store_settings
       SET banner_image_path = NULL
       WHERE store_id::text = $1 AND banner_image_path = $2`,
      [String(logRow.store_id), logRow.storage_path]
    );
  } else if (logRow.upload_type === "product_image") {
    await pool.query(
      `DELETE FROM product_images WHERE storage_path = $1`,
      [logRow.storage_path]
    );
  }
}

const getModerationImages = async (req, res) => {
  try {
    await ensureModerationTable();
    const statusFilter = String(req.query.status || "pending_review").trim();
    const allowedStatuses = ["pending_review", "blocked", "approved", "removed", "all"];
    const activeStatus = allowedStatuses.includes(statusFilter)
      ? statusFilter
      : "pending_review";

    const [logsResult, countsResult] = await Promise.all([
      pool.query(
        `SELECT
           m.*,
           u.full_name AS uploader_name,
           u.email AS uploader_email,
           s.business_name AS store_name
         FROM image_moderation_logs m
         LEFT JOIN users u ON u.user_id::text = m.user_id
         LEFT JOIN stores s ON s.store_id::text = m.store_id
         WHERE ($1 = 'all' OR m.status = $1)
         ORDER BY m.created_at DESC
         LIMIT 100`,
        [activeStatus]
      ),
      pool.query(
        `SELECT status, COUNT(*)::INTEGER AS total
         FROM image_moderation_logs
         GROUP BY status`
      ),
    ]);

    const counts = {
      pending_review: 0,
      blocked: 0,
      approved: 0,
      removed: 0,
    };

    for (const row of countsResult.rows) {
      if (row.status in counts) {
        counts[row.status] = row.total;
      }
    }

    return res.status(200).json({
      success: true,
      data: logsResult.rows,
      counts,
    });
  } catch (error) {
    console.error("Get Moderation Images Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve image moderation logs.",
    });
  }
};

const approveModerationImage = async (req, res) => {
  try {
    await ensureModerationTable();
    const { logId } = req.params;

    const result = await pool.query(
      `UPDATE image_moderation_logs
       SET status = 'approved',
           reviewed_by = $1,
           reviewed_at = NOW()
       WHERE log_id = $2
       RETURNING *`,
      [String(req.user.user_id), logId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Moderation record not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Image marked as approved.",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Approve Moderation Image Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to approve image.",
    });
  }
};

const removeModerationImage = async (req, res) => {
  try {
    await ensureModerationTable();
    const { logId } = req.params;

    const existing = await pool.query(
      `SELECT * FROM image_moderation_logs WHERE log_id = $1`,
      [logId]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Moderation record not found.",
      });
    }

    const logRow = existing.rows[0];
    await deleteFlaggedAsset(logRow);

    const updated = await pool.query(
      `UPDATE image_moderation_logs
       SET status = 'removed',
           reviewed_by = $1,
           reviewed_at = NOW()
       WHERE log_id = $2
       RETURNING *`,
      [String(req.user.user_id), logId]
    );

    return res.status(200).json({
      success: true,
      message: "Image removed from storage and storefront.",
      data: updated.rows[0],
    });
  } catch (error) {
    console.error("Remove Moderation Image Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to remove image.",
    });
  }
};

const rescanPendingModerationImages = async (req, res) => {
  try {
    await ensureModerationTable();

    const pending = await pool.query(
      `SELECT *
       FROM image_moderation_logs
       WHERE status = 'pending_review'
         AND image_url IS NOT NULL
       ORDER BY created_at ASC
       LIMIT 20`
    );

    let approved = 0;
    let removed = 0;
    let stillPending = 0;

    for (const row of pending.rows) {
      try {
        const imgResp = await fetch(row.image_url, {
          signal: AbortSignal.timeout(10000),
        });
        if (!imgResp.ok) {
          stillPending++;
          continue;
        }

        const arrayBuf = await imgResp.arrayBuffer();
        const sanitized = await sanitizeAndPrepareImage(Buffer.from(arrayBuf));
        const moderation = await moderateImageBuffer(sanitized.moderationBuffer, {
          uploadType: row.upload_type,
        });

        if (moderation.status === "approved") {
          await pool.query(
            `UPDATE image_moderation_logs
             SET status = 'approved',
                 provider = $1,
                 category = $2,
                 reason = $3,
                 reviewed_by = $4,
                 reviewed_at = NOW()
             WHERE log_id = $5`,
            [
              moderation.provider,
              moderation.category,
              moderation.reason,
              `auto-rescan:${req.user.user_id}`,
              row.log_id,
            ]
          );
          approved++;
        } else if (moderation.status === "blocked") {
          await deleteFlaggedAsset(row);
          await pool.query(
            `UPDATE image_moderation_logs
             SET status = 'removed',
                 provider = $1,
                 category = $2,
                 reason = $3,
                 reviewed_by = $4,
                 reviewed_at = NOW()
             WHERE log_id = $5`,
            [
              moderation.provider,
              moderation.category,
              moderation.reason,
              `auto-rescan:${req.user.user_id}`,
              row.log_id,
            ]
          );
          removed++;
        } else {
          stillPending++;
        }
      } catch (itemErr) {
        console.error(`Rescan error for log ${row.log_id}:`, itemErr.message);
        stillPending++;
      }
    }

    return res.status(200).json({
      success: true,
      message: `Rescan complete: ${approved} approved, ${removed} removed, ${stillPending} still pending.`,
      summary: {
        scanned: pending.rows.length,
        approved,
        removed,
        stillPending,
      },
    });
  } catch (error) {
    console.error("Rescan Pending Images Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to rescan pending images.",
    });
  }
};


export { 
  getAdminUsers,
  updateUserRole,
  getModerationImages,
  approveModerationImage,
  removeModerationImage,
  rescanPendingModerationImages,
};