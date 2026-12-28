import pool from "../config/db.js";
import supabase from "../config/supabase.js";
import {
  ensureModerationTable,
  moderateImageBuffer,
  sanitizeAndPrepareImage,
} from "../services/imageModerationService.js";
import {
  ensurePlatformSettingsTable,
  invalidatePlatformSettingsCache,
} from "../services/platformSettingsService.js";
import {
  createSubscriptionPlan,
  deleteSubscriptionPlan,
  ensureSubscriptionTables,
  getAllSubscriptionPlans,
  updateSubscriptionPlan,
} from "../services/subscriptionService.js";
import { sendPushToUser } from "../services/pushNotificationService.js";


const getAdminUsers = async (req, res) => {
  try {
    const search = String(req.query.search || "").trim();
    const role = String(req.query.role || "").trim().toLowerCase();
    const status = String(req.query.status || "").trim().toLowerCase();
    const category = String(req.query.category || "").trim();

    const conditions = [];
    const values = [];

    if (search) {
      values.push(`%${search}%`);
      const idx = values.length;
      conditions.push(
        `(u.full_name ILIKE $${idx} OR u.email ILIKE $${idx} OR COALESCE(u.phone, '') ILIKE $${idx} OR COALESCE(u.city, '') ILIKE $${idx})`
      );
    }

    if (role && role !== "all") {
      values.push(role);
      conditions.push(`LOWER(u.role) = $${values.length}`);
    }

    if (status === "active") {
      conditions.push(`u.is_active = TRUE`);
    } else if (status === "suspended" || status === "inactive") {
      conditions.push(`u.is_active = FALSE`);
    }

    if (category && category !== "all") {
      values.push(category);
      conditions.push(`u.business_category = $${values.length}`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const offset = (page - 1) * limit;

    const [result, countResult, metaResult] = await Promise.all([
      pool.query(
        `
        SELECT
          u.user_id,
          u.full_name,
          u.email,
          u.phone,
          u.country,
          u.state,
          u.city,
          u.business_category,
          u.role,
          u.is_active,
          u.created_at,
          u.updated_at,
          u.last_login,
          (SELECT COUNT(*)::INTEGER FROM stores s WHERE s.owner_user_id = u.user_id) AS store_count
        FROM users u
        ${whereClause}
        ORDER BY u.created_at DESC
        LIMIT $${values.length + 1} OFFSET $${values.length + 2}
        `,
        [...values, limit, offset]
      ),
      pool.query(
        `SELECT COUNT(*)::INTEGER AS total FROM users u ${whereClause}`,
        values
      ),
      pool.query(`
        SELECT
          ARRAY(
            SELECT DISTINCT business_category
            FROM users
            WHERE business_category IS NOT NULL AND TRIM(business_category) <> ''
            ORDER BY business_category
          ) AS categories,
          ARRAY(
            SELECT DISTINCT LOWER(role)
            FROM users
            WHERE role IS NOT NULL
            ORDER BY LOWER(role)
          ) AS roles
      `),
    ]);

    const total = countResult.rows[0]?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return res.status(200).json({
      success: true,
      message: "Users retrieved successfully.",
      data: result.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
      filters: {
        categories: metaResult.rows[0]?.categories || [],
        roles: metaResult.rows[0]?.roles || ["user", "admin"],
      },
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

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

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

const updateUserStatus = async (req, res) => {
  try {
    const { userId } = req.params;
    const { is_active } = req.body;

    if (typeof is_active !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "is_active must be a boolean.",
      });
    }

    if (String(req.user.user_id) === String(userId) && !is_active) {
      return res.status(400).json({
        success: false,
        message: "You cannot suspend your own account.",
      });
    }

    const result = await pool.query(
      `
      UPDATE users
      SET
        is_active = $1,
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
      [is_active, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: is_active
        ? "User activated successfully."
        : "User suspended successfully.",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Update User Status Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update user status.",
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
    const deletedRes = await pool.query(
      `DELETE FROM product_images
       WHERE storage_path = $1
       RETURNING product_id, is_primary`,
      [logRow.storage_path]
    );
    const deletedImg = deletedRes.rows[0];
    if (deletedImg?.product_id) {
      if (deletedImg.is_primary) {
        const nextRes = await pool.query(
          `SELECT image_id
           FROM product_images
           WHERE product_id = $1
           ORDER BY display_order ASC, created_at ASC
           LIMIT 1`,
          [deletedImg.product_id]
        );
        if (nextRes.rows.length > 0) {
          await pool.query(
            `UPDATE product_images SET is_primary = TRUE WHERE image_id = $1`,
            [nextRes.rows[0].image_id]
          );
        }
      }
      await pool.query(
        `WITH ordered_images AS (
           SELECT image_id,
                  ROW_NUMBER() OVER (ORDER BY display_order ASC, created_at ASC) - 1 AS new_order
           FROM product_images
           WHERE product_id = $1
         )
         UPDATE product_images pi
         SET display_order = oi.new_order
         FROM ordered_images oi
         WHERE pi.image_id = oi.image_id`,
        [deletedImg.product_id]
      );
      const remainingRes = await pool.query(
        `SELECT COUNT(*)::INTEGER AS total
         FROM product_images
         WHERE product_id = $1`,
        [deletedImg.product_id]
      );
      if ((remainingRes.rows[0]?.total || 0) === 0) {
        await pool.query(
          `UPDATE products
           SET status = 'Draft', updated_at = NOW()
           WHERE product_id = $1 AND status = 'Published'`,
          [deletedImg.product_id]
        );
      }
    }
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


const getAdminStores = async (req, res) => {
  try {
    const search = String(req.query.search || "").trim();
    const status = String(req.query.status || "").trim();
    const category = String(req.query.category || "").trim();

    const conditions = [];
    const values = [];

    if (search) {
      values.push(`%${search}%`);
      const idx = values.length;
      conditions.push(
        `(s.business_name ILIKE $${idx} OR COALESCE(s.store_slug, '') ILIKE $${idx} OR COALESCE(u.full_name, '') ILIKE $${idx} OR COALESCE(u.email, '') ILIKE $${idx} OR COALESCE(s.city, '') ILIKE $${idx})`
      );
    }

    if (status && status.toLowerCase() !== "all") {
      values.push(status);
      conditions.push(`LOWER(s.status) = LOWER($${values.length})`);
    }

    if (category && category.toLowerCase() !== "all") {
      values.push(category);
      conditions.push(`s.business_category = $${values.length}`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const offset = (page - 1) * limit;

    const [result, countResult, metaResult] = await Promise.all([
      pool.query(
        `
        SELECT
          s.store_id,
          s.owner_user_id,
          s.business_name,
          s.business_category,
          s.phone,
          s.email,
          s.country,
          s.state,
          s.city,
          s.store_slug,
          s.status,
          s.created_at,
          s.updated_at,
          u.full_name AS owner_name,
          u.email AS owner_email,
          (SELECT COUNT(*)::INTEGER FROM products p WHERE p.store_id = s.store_id) AS product_count,
          (SELECT COUNT(*)::INTEGER FROM customer_orders o WHERE o.store_id = s.store_id) AS order_count
        FROM stores s
        LEFT JOIN users u ON u.user_id = s.owner_user_id
        ${whereClause}
        ORDER BY s.created_at DESC
        LIMIT $${values.length + 1} OFFSET $${values.length + 2}
        `,
        [...values, limit, offset]
      ),
      pool.query(
        `SELECT COUNT(*)::INTEGER AS total FROM stores s LEFT JOIN users u ON u.user_id = s.owner_user_id ${whereClause}`,
        values
      ),
      pool.query(`
        SELECT
          ARRAY(
            SELECT DISTINCT status
            FROM stores
            WHERE status IS NOT NULL AND TRIM(status) <> ''
            ORDER BY status
          ) AS statuses,
          ARRAY(
            SELECT DISTINCT business_category
            FROM stores
            WHERE business_category IS NOT NULL AND TRIM(business_category) <> ''
            ORDER BY business_category
          ) AS categories
      `),
    ]);

    const total = countResult.rows[0]?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return res.status(200).json({
      success: true,
      message: "Stores retrieved successfully.",
      data: result.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
      filters: {
        statuses: metaResult.rows[0]?.statuses || ["Published", "Draft", "Suspended"],
        categories: metaResult.rows[0]?.categories || [],
      },
    });
  } catch (error) {
    console.error("Get Admin Stores Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve stores.",
    });
  }
};

let storeStatusMigrated = false;
let storeStatusMigratePromise = null;

export async function ensureStoreSuspendedStatus() {
  if (storeStatusMigrated) return;
  if (!storeStatusMigratePromise) {
    storeStatusMigratePromise = (async () => {
      const colRes = await pool.query(
        `SELECT data_type, udt_name
         FROM information_schema.columns
         WHERE table_schema = 'public'
           AND table_name = 'stores'
           AND column_name = 'status'
         LIMIT 1`
      );

      const col = colRes.rows[0];
      if (col?.data_type === "USER-DEFINED" && col.udt_name) {
        await pool.query(
          `ALTER TYPE "${col.udt_name}" ADD VALUE IF NOT EXISTS 'Suspended'`
        );
      } else {
        await pool.query(`
          DO $$
          DECLARE r RECORD;
          BEGIN
            FOR r IN
              SELECT conname
              FROM pg_constraint
              WHERE conrelid = 'public.stores'::regclass
                AND contype = 'c'
                AND pg_get_constraintdef(oid) ILIKE '%status%'
            LOOP
              EXECUTE format('ALTER TABLE public.stores DROP CONSTRAINT %I', r.conname);
            END LOOP;
          END $$;
        `);
        await pool.query(`
          ALTER TABLE public.stores
          ADD CONSTRAINT stores_status_check
          CHECK (status IN ('Draft', 'Published', 'Suspended'))
        `);
      }

      storeStatusMigrated = true;
    })().finally(() => {
      storeStatusMigratePromise = null;
    });
  }
  await storeStatusMigratePromise;
}

const updateStoreStatus = async (req, res) => {
  try {
    const { storeId } = req.params;
    const { status } = req.body;

    const allowedStatuses = ["Published", "Draft", "Suspended"];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status. Allowed values: Published, Draft, Suspended.",
      });
    }

    if (status === "Suspended") {
      await ensureStoreSuspendedStatus();
    }

    const result = await pool.query(
      `
      UPDATE stores
      SET
        status = $1,
        updated_at = NOW()
      WHERE store_id = $2
      RETURNING store_id, business_name, status, updated_at
      `,
      [status, storeId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Store not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Store status updated to ${status}.`,
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Update Store Status Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update store status.",
    });
  }
};

const getAdminActivity = async (req, res) => {
  try {
    await ensureModerationTable();

    const typeFilter = String(req.query.type || "all").trim().toLowerCase();
    const search = String(req.query.search || "").trim();
    const limit = Math.min(Math.max(Number(req.query.limit) || 15, 1), 100);
    const offset = Math.max(Number(req.query.offset) || 0, 0);

    const conditions = [];
    const values = [];

    if (typeFilter && typeFilter !== "all") {
      values.push(typeFilter);
      conditions.push(`type = $${values.length}`);
    }

    if (search) {
      values.push(`%${search}%`);
      const idx = values.length;
      conditions.push(`(title ILIKE $${idx} OR description ILIKE $${idx})`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    values.push(limit, offset);
    const limitIdx = values.length - 1;
    const offsetIdx = values.length;

    const result = await pool.query(
      `
      WITH all_events AS (
        SELECT
          'user-' || user_id::text AS id,
          'user' AS type,
          'New user registered' AS title,
          full_name || ' (' || email || ')' AS description,
          created_at
        FROM users

        UNION ALL

        SELECT
          'store-' || s.store_id::text AS id,
          'store' AS type,
          'Store ' || LOWER(COALESCE(s.status, 'created')) AS title,
          s.business_name || COALESCE(' · ' || u.full_name, '') AS description,
          s.created_at
        FROM stores s
        LEFT JOIN users u ON u.user_id = s.owner_user_id

        UNION ALL

        SELECT
          'order-' || o.order_id::text AS id,
          'order' AS type,
          'Order ' || COALESCE(o.order_number, o.order_id::text) AS title,
          COALESCE(o.customer_name, 'Customer') || ' ordered from ' || COALESCE(s.business_name, 'Store') AS description,
          o.created_at
        FROM customer_orders o
        LEFT JOIN stores s ON s.store_id = o.store_id

        UNION ALL

        SELECT
          'customer-' || customer_id::text AS id,
          'account' AS type,
          'New customer signed up' AS title,
          full_name || COALESCE(' (' || COALESCE(email, phone) || ')', '') AS description,
          created_at
        FROM customers

        UNION ALL

        SELECT
          'mod-' || log_id::text AS id,
          'moderation' AS type,
          'Image ' || REPLACE(status, '_', ' ') AS title,
          REPLACE(upload_type, '_', ' ') || COALESCE(' · ' || reason, '') AS description,
          created_at
        FROM image_moderation_logs
      )
      SELECT id, type, title, description, created_at,
             COUNT(*) OVER()::INTEGER AS total_count
      FROM all_events
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${limitIdx} OFFSET $${offsetIdx}
      `,
      values
    );

    const total = result.rows[0]?.total_count || 0;
    const rows = result.rows.map(({ total_count, ...rest }) => rest);

    return res.status(200).json({
      success: true,
      message: "Platform activity retrieved successfully.",
      data: rows,
      pagination: {
        total,
        limit,
        offset,
        hasMore: offset + rows.length < total,
      },
    });
  } catch (error) {
    console.error("Get Admin Activity Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve platform activity.",
    });
  }
};

const getAdminSettings = async (req, res) => {
  try {
    await ensurePlatformSettingsTable();

    const [settingsResult, adminResult] = await Promise.all([
      pool.query(`SELECT * FROM platform_settings WHERE setting_id = 1 LIMIT 1`),
      pool.query(
        `SELECT user_id, full_name, email, role, created_at, last_login
         FROM users
         WHERE user_id = $1
         LIMIT 1`,
        [req.user.user_id]
      ),
    ]);

    const row = settingsResult.rows[0] || {};
    const admin = adminResult.rows[0] || {};

    return res.status(200).json({
      success: true,
      data: {
        general: {
          platformName: row.platform_name || "CartGalaxy",
          supportEmail: row.support_email || "support@cartgalaxy.app",
          platformStatus: row.platform_status || "Operational",
        },
        platform: {
          allowRegistrations: row.allow_registrations ?? true,
          allowNewStores: row.allow_new_stores ?? true,
          maintenanceMode: row.maintenance_mode ?? false,
        },
        account: {
          userId: admin.user_id || req.user.user_id,
          role: admin.role || req.user.role || "admin",
          createdAt: admin.created_at || null,
          lastLogin: admin.last_login || null,
        },
      },
    });
  } catch (error) {
    console.error("Get Admin Settings Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load platform settings.",
    });
  }
};

const updateAdminSettings = async (req, res) => {
  try {
    await ensurePlatformSettingsTable();

    const { general, platform } = req.body || {};

    const allowedStatuses = ["Operational", "Degraded", "Under Maintenance"];
    if (general?.platformStatus && !allowedStatuses.includes(general.platformStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid platform status.",
      });
    }

    const existing = await pool.query(
      `SELECT * FROM platform_settings WHERE setting_id = 1 LIMIT 1`
    );
    const current = existing.rows[0] || {};

    const nextPlatformName = current.platform_name || "CartGalaxy";

    const nextSupportEmail = current.support_email || "support@cartgalaxy.app";

    const nextPlatformStatus =
      general?.platformStatus !== undefined
        ? general.platformStatus
        : current.platform_status || "Operational";

    const nextAllowRegistrations =
      typeof platform?.allowRegistrations === "boolean"
        ? platform.allowRegistrations
        : current.allow_registrations ?? true;

    const nextAllowNewStores =
      typeof platform?.allowNewStores === "boolean"
        ? platform.allowNewStores
        : current.allow_new_stores ?? true;

    const nextMaintenanceMode =
      typeof platform?.maintenanceMode === "boolean"
        ? platform.maintenanceMode
        : current.maintenance_mode ?? false;

    const updated = await pool.query(
      `UPDATE platform_settings
       SET platform_name = $1,
           support_email = $2,
           platform_status = $3,
           allow_registrations = $4,
           allow_new_stores = $5,
           maintenance_mode = $6,
           updated_by = $7,
           updated_at = NOW()
       WHERE setting_id = 1
       RETURNING *`,
      [
        nextPlatformName,
        nextSupportEmail,
        nextPlatformStatus,
        nextAllowRegistrations,
        nextAllowNewStores,
        nextMaintenanceMode,
        String(req.user.user_id),
      ]
    );

    const row = updated.rows[0];
    invalidatePlatformSettingsCache();
    return res.status(200).json({
      success: true,
      message: "Platform settings saved successfully.",
      data: {
        general: {
          platformName: row.platform_name,
          supportEmail: row.support_email,
          platformStatus: row.platform_status,
        },
        platform: {
          allowRegistrations: row.allow_registrations,
          allowNewStores: row.allow_new_stores,
          maintenanceMode: row.maintenance_mode,
        },
      },
    });
  } catch (error) {
    console.error("Update Admin Settings Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to save platform settings.",
    });
  }
};

const getAdminOverview = async (req, res) => {
  try {
    await ensureModerationTable();

    const [
      countsResult,
      storeBreakdownResult,
      recentUsersResult,
      recentActivityResult,
    ] = await Promise.all([
      pool.query(`
        SELECT
          (SELECT COUNT(*)::INTEGER FROM users) AS total_users,
          (SELECT COUNT(*)::INTEGER FROM stores) AS total_stores,
          (SELECT COUNT(*)::INTEGER FROM customer_orders) AS total_orders,
          (SELECT COUNT(*)::INTEGER FROM customers) AS total_customers,
          (SELECT COUNT(*)::INTEGER FROM image_moderation_logs WHERE status = 'pending_review') AS pending_moderation
      `),
      pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE status = 'Published')::INTEGER AS published_stores,
          COUNT(*) FILTER (WHERE status = 'Draft')::INTEGER AS draft_stores,
          COUNT(*) FILTER (WHERE status = 'Suspended')::INTEGER AS suspended_stores
        FROM stores
      `),
      pool.query(`
        SELECT user_id, full_name, email, is_active, created_at
        FROM users
        ORDER BY created_at DESC
        LIMIT 4
      `),
      pool.query(`
        WITH all_events AS (
          SELECT
            'user-' || user_id::text AS id,
            'user' AS type,
            'New user registered' AS title,
            full_name || ' (' || email || ')' AS description,
            created_at
          FROM users

          UNION ALL

          SELECT
            'store-' || s.store_id::text AS id,
            'store' AS type,
            'Store ' || LOWER(COALESCE(s.status, 'created')) AS title,
            s.business_name AS description,
            s.created_at
          FROM stores s

          UNION ALL

          SELECT
            'order-' || o.order_id::text AS id,
            'order' AS type,
            'Order ' || COALESCE(o.order_number, o.order_id::text) AS title,
            COALESCE(o.customer_name, 'Customer') || ' ordered from ' || COALESCE(s.business_name, 'Store') AS description,
            o.created_at
          FROM customer_orders o
          LEFT JOIN stores s ON s.store_id = o.store_id

          UNION ALL

          SELECT
            'mod-' || log_id::text AS id,
            'moderation' AS type,
            'Image ' || REPLACE(status, '_', ' ') AS title,
            REPLACE(upload_type, '_', ' ') || COALESCE(' · ' || reason, '') AS description,
            created_at
          FROM image_moderation_logs
        )
        SELECT id, type, title, description, created_at
        FROM all_events
        ORDER BY created_at DESC
        LIMIT 6
      `),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        stats: countsResult.rows[0] || {
          total_users: 0,
          total_stores: 0,
          total_orders: 0,
          total_customers: 0,
          pending_moderation: 0,
        },
        storeBreakdown: storeBreakdownResult.rows[0] || {
          published_stores: 0,
          draft_stores: 0,
          suspended_stores: 0,
        },
        recentUsers: recentUsersResult.rows,
        recentActivity: recentActivityResult.rows,
      },
    });
  } catch (error) {
    console.error("Get Admin Overview Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load admin overview.",
    });
  }
};

const getAdminSubscriptions = async (req, res) => {
  try {
    await ensureSubscriptionTables();
    const statusFilter = String(req.query.status || "all").trim();
    const planTypeFilter = String(req.query.planType || "all").trim();
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const reqPage = Math.max(1, Number.parseInt(req.query.reqPage, 10) || 1);
    const subPage = Math.max(1, Number.parseInt(req.query.subPage, 10) || 1);
    const reqOffset = (reqPage - 1) * limit;
    const subOffset = (subPage - 1) * limit;

    const subConditions = [
      `(s.plan_id = 'free-forever' OR s.expires_at IS NULL OR s.expires_at > NOW())`,
    ];
    if (planTypeFilter === "paid") {
      subConditions.push(`s.amount_inr > 0`);
    } else if (planTypeFilter === "trial") {
      subConditions.push(`s.plan_id = 'free-trial'`);
    } else if (planTypeFilter === "free_forever") {
      subConditions.push(`s.plan_id = 'free-forever'`);
    }
    const subWhereClause = `WHERE ${subConditions.join(" AND ")}`;

    const [requestsRes, reqCountRes, subsRes, subCountRes, statsRes] = await Promise.all([
      pool.query(
        `SELECT
           r.*,
           u.full_name AS owner_name,
           u.email AS owner_email
         FROM subscription_payment_requests r
         LEFT JOIN users u ON u.user_id::text = r.user_id
         WHERE ($1 = 'all' OR r.status = $1)
           AND r.status <> 'expired'
         ORDER BY
           CASE WHEN r.status = 'pending_verification' THEN 0 ELSE 1 END,
           r.created_at DESC
         LIMIT $2 OFFSET $3`,
        [statusFilter, limit, reqOffset]
      ),
      pool.query(
        `SELECT COUNT(*)::INTEGER AS total
         FROM subscription_payment_requests r
         WHERE ($1 = 'all' OR r.status = $1)
           AND r.status <> 'expired'`,
        [statusFilter]
      ),
      pool.query(
        `SELECT
           s.*,
           u.full_name AS owner_name,
           u.email AS owner_email
         FROM user_subscriptions s
         LEFT JOIN users u ON u.user_id::text = s.user_id
         ${subWhereClause}
         ORDER BY s.updated_at DESC
         LIMIT $1 OFFSET $2`,
        [limit, subOffset]
      ),
      pool.query(
        `SELECT COUNT(*)::INTEGER AS total
         FROM user_subscriptions s
         ${subWhereClause}`
      ),
      pool.query(`
        SELECT
          (SELECT COUNT(*)::INTEGER FROM user_subscriptions WHERE expires_at > NOW() AND amount_inr > 0) AS active_paid,
          (SELECT COUNT(*)::INTEGER FROM user_subscriptions WHERE expires_at > NOW() AND amount_inr = 0) AS trial_users,
          (SELECT COUNT(*)::INTEGER FROM user_subscriptions WHERE expires_at <= NOW()) AS expired_users,
          (SELECT COUNT(*)::INTEGER FROM subscription_payment_requests WHERE status = 'pending_verification') AS pending_verifications,
          (SELECT COALESCE(SUM(amount_inr), 0)::INTEGER FROM subscription_payment_requests WHERE status = 'approved') AS total_revenue
      `),
    ]);

    const reqTotal = reqCountRes.rows[0]?.total || 0;
    const subTotal = subCountRes.rows[0]?.total || 0;

    return res.status(200).json({
      success: true,
      data: {
        requests: requestsRes.rows,
        subscriptions: subsRes.rows,
        requestsPagination: {
          page: reqPage,
          limit,
          total: reqTotal,
          totalPages: Math.max(1, Math.ceil(reqTotal / limit)),
        },
        subscriptionsPagination: {
          page: subPage,
          limit,
          total: subTotal,
          totalPages: Math.max(1, Math.ceil(subTotal / limit)),
        },
        stats: statsRes.rows[0] || {
          active_paid: 0,
          trial_users: 0,
          expired_users: 0,
          pending_verifications: 0,
          total_revenue: 0,
        },
      },
    });
  } catch (error) {
    console.error("Get Admin Subscriptions Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load subscriptions.",
    });
  }
};

const approveAdminSubscription = async (req, res) => {
  const client = await pool.connect();
  try {
    await ensureSubscriptionTables();
    const { requestId } = req.params;
    const { adminNote } = req.body || {};

    await client.query("BEGIN");

    const reqRes = await client.query(
      `SELECT * FROM subscription_payment_requests WHERE request_id = $1 FOR UPDATE`,
      [requestId]
    );

    if (reqRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Payment request not found.",
      });
    }

    const paymentReq = reqRes.rows[0];
    if (paymentReq.status !== "pending_verification") {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Only pending verification requests can be approved.",
      });
    }

    await client.query(
      `UPDATE subscription_payment_requests
       SET status = 'approved',
           admin_note = $1,
           reviewed_by = $2,
           reviewed_at = NOW()
       WHERE request_id = $3`,
      [adminNote || "Verified & approved", String(req.user.user_id), requestId]
    );

    await client.query(
      `INSERT INTO user_subscriptions (
         user_id, plan_id, plan_name, amount_inr, product_limit, status, starts_at, expires_at, updated_at
       )
       VALUES (
         $1, $2, $3, $4, $5, 'active', NOW(),
         (((NOW() AT TIME ZONE 'Asia/Kolkata')::date + 1)::timestamp AT TIME ZONE 'Asia/Kolkata') + ($6 || ' days')::INTERVAL,
         NOW()
       )
       ON CONFLICT (user_id) DO UPDATE SET
         plan_id = EXCLUDED.plan_id,
         plan_name = EXCLUDED.plan_name,
         amount_inr = EXCLUDED.amount_inr,
         product_limit = EXCLUDED.product_limit,
         status = 'active',
         starts_at = NOW(),
         expires_at = CASE
           WHEN user_subscriptions.expires_at IS NOT NULL
             AND user_subscriptions.expires_at > NOW()
             AND user_subscriptions.amount_inr > 0
             THEN user_subscriptions.expires_at + ($6 || ' days')::INTERVAL
           ELSE (((NOW() AT TIME ZONE 'Asia/Kolkata')::date + 1)::timestamp AT TIME ZONE 'Asia/Kolkata') + ($6 || ' days')::INTERVAL
         END,
         updated_at = NOW()`,
      [
        paymentReq.user_id,
        paymentReq.plan_id,
        paymentReq.plan_name,
        paymentReq.amount_inr,
        paymentReq.product_limit,
        paymentReq.duration_days,
      ]
    );

    await client.query("COMMIT");

    sendPushToUser(paymentReq.user_id, {
      title: "Subscription Activated!",
      body: `Your ${paymentReq.plan_name} plan (up to ${paymentReq.product_limit} products) is now active.`,
      url: "/subscription",
      tag: `sub-approved-${requestId}`,
    });

    return res.status(200).json({
      success: true,
      message: "Payment verified and subscription activated.",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Approve Admin Subscription Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to approve subscription.",
    });
  } finally {
    client.release();
  }
};

const rejectAdminSubscription = async (req, res) => {
  try {
    await ensureSubscriptionTables();
    const { requestId } = req.params;
    const { adminNote } = req.body || {};

    const result = await pool.query(
      `UPDATE subscription_payment_requests
       SET status = 'rejected',
           admin_note = $1,
           reviewed_by = $2,
           reviewed_at = NOW()
       WHERE request_id = $3 AND status = 'pending_verification'
       RETURNING *`,
      [
        adminNote || "Payment could not be verified in bank records.",
        String(req.user.user_id),
        requestId,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Pending payment request not found.",
      });
    }

    const rejectedReq = result.rows[0];
    sendPushToUser(rejectedReq.user_id, {
      title: "Payment Verification Update",
      body: `Your payment request (${rejectedReq.reference_code}) was rejected: ${rejectedReq.admin_note}`,
      url: "/subscription",
      tag: `sub-rejected-${requestId}`,
    });

    return res.status(200).json({
      success: true,
      message: "Payment request rejected.",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Reject Admin Subscription Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to reject payment request.",
    });
  }
};

const getAdminSubscriptionPlans = async (req, res) => {
  try {
    const plans = await getAllSubscriptionPlans();
    return res.status(200).json({
      success: true,
      data: plans,
    });
  } catch (error) {
    console.error("Get Admin Subscription Plans Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load subscription plans.",
    });
  }
};

const createAdminSubscriptionPlan = async (req, res) => {
  try {
    const plan = await createSubscriptionPlan(req.body || {});
    return res.status(201).json({
      success: true,
      message: "Subscription plan created successfully.",
      data: plan,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    console.error("Create Admin Subscription Plan Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to create subscription plan.",
    });
  }
};

const updateAdminSubscriptionPlan = async (req, res) => {
  try {
    const { planId } = req.params;
    const plan = await updateSubscriptionPlan(planId, req.body || {});
    return res.status(200).json({
      success: true,
      message: "Subscription plan updated successfully.",
      data: plan,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    console.error("Update Admin Subscription Plan Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update subscription plan.",
    });
  }
};

const deleteAdminSubscriptionPlan = async (req, res) => {
  try {
    const { planId } = req.params;
    const result = await deleteSubscriptionPlan(planId);
    return res.status(200).json({
      success: true,
      message: "Subscription plan deleted successfully.",
      data: result,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    console.error("Delete Admin Subscription Plan Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete subscription plan.",
    });
  }
};

const getExpiringSubscriptions = async (req, res) => {
  try {
    await ensureSubscriptionTables();
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const offset = (page - 1) * limit;

    const [result, countResult] = await Promise.all([
      pool.query(
        `SELECT
           s.subscription_id,
           s.user_id,
           s.plan_id,
           s.plan_name,
           s.amount_inr,
           s.product_limit,
           s.status,
           s.expires_at,
           CEIL(EXTRACT(EPOCH FROM (s.expires_at - NOW())) / 86400.0)::INTEGER AS days_remaining,
           u.full_name AS owner_name,
           u.email AS owner_email,
           u.phone AS owner_phone,
           st.business_name AS store_name,
           st.phone AS store_phone,
           COALESCE(
             (
               SELECT json_agg(
                 json_build_object(
                   'milestone_days', r.milestone_days,
                   'sent_at', r.sent_at
                 )
                 ORDER BY r.milestone_days DESC
               )
               FROM subscription_expiry_reminders r
               WHERE r.user_id = s.user_id
                 AND date_trunc('second', r.subscription_expires_at) = date_trunc('second', s.expires_at)
             ),
             '[]'::json
           ) AS sent_reminders
         FROM user_subscriptions s
         LEFT JOIN users u ON u.user_id::text = s.user_id
         LEFT JOIN LATERAL (
           SELECT business_name, phone
           FROM stores
           WHERE owner_user_id::text = s.user_id
           ORDER BY created_at ASC
           LIMIT 1
         ) st ON TRUE
         WHERE s.plan_id <> 'free-forever'
           AND s.expires_at IS NOT NULL
           AND s.expires_at <= NOW() + INTERVAL '15 days'
           AND s.expires_at >= NOW() - INTERVAL '7 days'
         ORDER BY s.expires_at ASC
         LIMIT $1 OFFSET $2`,
        [limit, offset]
      ),
      pool.query(
        `SELECT COUNT(*)::INTEGER AS total
         FROM user_subscriptions s
         WHERE s.plan_id <> 'free-forever'
           AND s.expires_at IS NOT NULL
           AND s.expires_at <= NOW() + INTERVAL '15 days'
           AND s.expires_at >= NOW() - INTERVAL '7 days'`
      ),
    ]);

    const total = countResult.rows[0]?.total || 0;

    return res.status(200).json({
      success: true,
      data: result.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("Get Expiring Subscriptions Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load expiring subscriptions.",
    });
  }
};

const markExpiryReminderSent = async (req, res) => {
  try {
    await ensureSubscriptionTables();
    const { userId } = req.params;
    const { milestoneDays, expiresAt } = req.body || {};

    const milestone = Number(milestoneDays);
    if (![15, 10, 7, 3, 1].includes(milestone)) {
      return res.status(400).json({
        success: false,
        message: "Milestone must be one of 15, 10, 7, 3, or 1 days.",
      });
    }

    if (!expiresAt) {
      return res.status(400).json({
        success: false,
        message: "Subscription expiry timestamp is required.",
      });
    }

    const parsedExpiry = new Date(expiresAt);
    if (Number.isNaN(parsedExpiry.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid subscription expiry timestamp.",
      });
    }

    const inserted = await pool.query(
      `INSERT INTO subscription_expiry_reminders (
         user_id, subscription_expires_at, milestone_days, channel, sent_by
       )
       VALUES (
         $1,
         COALESCE(
           (SELECT expires_at FROM user_subscriptions WHERE user_id = $1 LIMIT 1),
           $2::timestamptz
         ),
         $3,
         'whatsapp',
         $4
       )
       ON CONFLICT (user_id, subscription_expires_at, milestone_days)
       DO UPDATE SET sent_at = NOW(), sent_by = EXCLUDED.sent_by
       RETURNING *`,
      [String(userId), expiresAt, milestone, String(req.user.user_id)]
    );

    return res.status(200).json({
      success: true,
      message: `${milestone}-day WhatsApp reminder marked as sent.`,
      data: inserted.rows[0],
    });
  } catch (error) {
    console.error("Mark Expiry Reminder Sent Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to save reminder status.",
    });
  }
};

export { 
  getAdminUsers,
  updateUserRole,
  updateUserStatus,
  getAdminStores,
  updateStoreStatus,
  getAdminActivity,
  getAdminSettings,
  updateAdminSettings,
  getAdminOverview,
  getAdminSubscriptions,
  approveAdminSubscription,
  rejectAdminSubscription,
  getExpiringSubscriptions,
  markExpiryReminderSent,
  getAdminSubscriptionPlans,
  createAdminSubscriptionPlan,
  updateAdminSubscriptionPlan,
  deleteAdminSubscriptionPlan,
  getModerationImages,
  approveModerationImage,
  removeModerationImage,
  rescanPendingModerationImages,
};