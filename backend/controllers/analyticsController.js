import crypto from "crypto";
import pool from "../config/db.js";

const ZERO_UUID = "00000000-0000-0000-0000-000000000000";
const BOT_REGEX =
  /bot|crawler|spider|crawling|headless|lighthouse|pingdom|uptimerobot|slurp|bingpreview|facebookexternalhit|whatsapp/i;

const isValidUUID = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value || ""
  );

let schemaReady = false;
let lastCleanupAt = 0;

export async function ensureAnalyticsSchema() {
  if (schemaReady) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.analytics_daily_stats (
      stat_date DATE NOT NULL,
      page_type VARCHAR(30) NOT NULL,
      page_path VARCHAR(255) NOT NULL,
      store_id UUID REFERENCES public.stores(store_id) ON DELETE CASCADE,
      store_key UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000'::uuid,
      device_type VARCHAR(20) NOT NULL DEFAULT 'desktop',
      page_views INTEGER NOT NULL DEFAULT 0,
      unique_visitors INTEGER NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (stat_date, page_path, store_key, device_type)
    );
    CREATE INDEX IF NOT EXISTS idx_analytics_daily_stats_date
      ON public.analytics_daily_stats (stat_date DESC);
    CREATE INDEX IF NOT EXISTS idx_analytics_daily_stats_store
      ON public.analytics_daily_stats (store_id, stat_date DESC);

    CREATE TABLE IF NOT EXISTS public.analytics_daily_visitors (
      visit_date DATE NOT NULL,
      visitor_key VARCHAR(64) NOT NULL,
      page_path VARCHAR(255) NOT NULL,
      store_key UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000'::uuid,
      device_type VARCHAR(20) NOT NULL DEFAULT 'desktop',
      page_type VARCHAR(30) NOT NULL DEFAULT 'landing',
      last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (visit_date, visitor_key, page_path, store_key, device_type)
    );
    CREATE INDEX IF NOT EXISTS idx_analytics_daily_visitors_last_seen
      ON public.analytics_daily_visitors (last_seen_at DESC);
  `);
  schemaReady = true;
}

// POST /api/analytics/track
export const trackPageVisit = async (req, res) => {
  try {
    const userAgent = req.headers["user-agent"] || "";
    if (BOT_REGEX.test(userAgent)) {
      return res.status(200).json({ success: true, ignored: "bot" });
    }

    await ensureAnalyticsSchema();

    const {
      pagePath = "/",
      pageType = "landing",
      storeId: rawStoreId = null,
      storeSlug = null,
      visitorId = "",
      deviceType = "desktop",
    } = req.body || {};

    const cleanPath = String(pagePath || "/").split("?")[0].slice(0, 250) || "/";
    const cleanPageType = ["landing", "marketing", "storefront"].includes(pageType)
      ? pageType
      : "landing";
    const cleanDevice = ["mobile", "tablet", "desktop"].includes(deviceType)
      ? deviceType
      : "desktop";

    let resolvedStoreId = isValidUUID(rawStoreId) ? rawStoreId : null;

    if (!resolvedStoreId && cleanPageType === "storefront") {
      const slugToLookup =
        storeSlug ||
        (cleanPath.startsWith("/store/")
          ? decodeURIComponent(cleanPath.slice("/store/".length).split("/")[0] || "")
          : "");
      if (slugToLookup) {
        const storeRes = await pool.query(
          `SELECT store_id FROM public.stores WHERE LOWER(store_slug) = LOWER($1) LIMIT 1`,
          [slugToLookup]
        );
        resolvedStoreId = storeRes.rows[0]?.store_id || null;
      }
    }

    const storeKey = resolvedStoreId || ZERO_UUID;

    // Hash visitorId so no raw identifiers or PII are stored
    const rawVisitor = String(visitorId || userAgent || "anon").slice(0, 128);
    const visitorKey = crypto
      .createHash("sha256")
      .update(rawVisitor)
      .digest("hex")
      .slice(0, 48);

    const visitorRes = await pool.query(
      `INSERT INTO public.analytics_daily_visitors
         (visit_date, visitor_key, page_path, store_key, device_type, page_type, last_seen_at)
       VALUES (CURRENT_DATE, $1, $2, $3, $4, $5, NOW())
       ON CONFLICT (visit_date, visitor_key, page_path, store_key, device_type)
       DO UPDATE SET last_seen_at = NOW(), page_type = EXCLUDED.page_type
       RETURNING (xmax = 0) AS is_new_today`,
      [visitorKey, cleanPath, storeKey, cleanDevice, cleanPageType]
    );

    const isNewToday = Boolean(visitorRes.rows[0]?.is_new_today);

    await pool.query(
      `INSERT INTO public.analytics_daily_stats
         (stat_date, page_type, page_path, store_id, store_key, device_type, page_views, unique_visitors, updated_at)
       VALUES (CURRENT_DATE, $1, $2, $3, $4, $5, 1, $6, NOW())
       ON CONFLICT (stat_date, page_path, store_key, device_type)
       DO UPDATE SET
         page_views = public.analytics_daily_stats.page_views + 1,
         unique_visitors = public.analytics_daily_stats.unique_visitors + $6,
         store_id = COALESCE(public.analytics_daily_stats.store_id, EXCLUDED.store_id),
         updated_at = NOW()`,
      [cleanPageType, cleanPath, resolvedStoreId, storeKey, cleanDevice, isNewToday ? 1 : 0]
    );

    // Prune visitor dedup rows older than 3 days at most once per hour
    const now = Date.now();
    if (now - lastCleanupAt > 60 * 60 * 1000) {
      lastCleanupAt = now;
      pool
        .query(`DELETE FROM public.analytics_daily_visitors WHERE visit_date < CURRENT_DATE - INTERVAL '3 days'`)
        .catch(() => {});
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Analytics Track Error:", error);
    return res.status(500).json({ success: false, message: "Failed to track visit." });
  }
};

// GET /api/admin/analytics
export const getAdminAnalytics = async (req, res) => {
  try {
    await ensureAnalyticsSchema();

    const {
      range = "7d",
      startDate = "",
      endDate = "",
      pageType = "all",
      deviceType = "all",
      storeId = "all",
      search = "",
    } = req.query;

    const conditions = [];
    const params = [];

    if (range === "today") {
      conditions.push(`s.stat_date = CURRENT_DATE`);
    } else if (range === "7d") {
      conditions.push(`s.stat_date >= CURRENT_DATE - INTERVAL '6 days'`);
    } else if (range === "30d") {
      conditions.push(`s.stat_date >= CURRENT_DATE - INTERVAL '29 days'`);
    } else if (range === "custom" && startDate && endDate) {
      params.push(startDate, endDate);
      conditions.push(`s.stat_date BETWEEN $${params.length - 1}::date AND $${params.length}::date`);
    }

    if (["landing", "marketing", "storefront"].includes(pageType)) {
      params.push(pageType);
      conditions.push(`s.page_type = $${params.length}`);
    }

    if (["mobile", "desktop", "tablet"].includes(deviceType)) {
      params.push(deviceType);
      conditions.push(`s.device_type = $${params.length}`);
    }

    if (storeId && storeId !== "all" && isValidUUID(storeId)) {
      params.push(storeId);
      conditions.push(`s.store_id = $${params.length}`);
    }

    const searchTrimmed = String(search || "").trim();
    if (searchTrimmed) {
      params.push(`%${searchTrimmed}%`);
      conditions.push(
        `(st.business_name ILIKE $${params.length} OR st.store_slug ILIKE $${params.length} OR s.page_path ILIKE $${params.length})`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const [realtimeRes, summaryRes, trendRes, pagesRes, storesRes, allStoresRes] =
      await Promise.all([
        pool.query(`
          SELECT
            COUNT(DISTINCT visitor_key) AS active_visitors_5m,
            COUNT(DISTINCT CASE WHEN page_type IN ('landing', 'marketing') THEN visitor_key END) AS active_landing_5m,
            COUNT(DISTINCT CASE WHEN page_type = 'storefront' THEN visitor_key END) AS active_storefront_5m
          FROM public.analytics_daily_visitors
          WHERE last_seen_at >= NOW() - INTERVAL '5 minutes'
        `),
        pool.query(
          `SELECT
             COALESCE(SUM(s.page_views), 0)::int AS total_views,
             COALESCE(SUM(s.unique_visitors), 0)::int AS total_unique_visitors,
             COALESCE(SUM(CASE WHEN s.page_type = 'landing' THEN s.page_views ELSE 0 END), 0)::int AS landing_views,
             COALESCE(SUM(CASE WHEN s.page_type = 'landing' THEN s.unique_visitors ELSE 0 END), 0)::int AS landing_unique,
             COALESCE(SUM(CASE WHEN s.page_type = 'marketing' THEN s.page_views ELSE 0 END), 0)::int AS marketing_views,
             COALESCE(SUM(CASE WHEN s.page_type = 'storefront' THEN s.page_views ELSE 0 END), 0)::int AS storefront_views,
             COALESCE(SUM(CASE WHEN s.page_type = 'storefront' THEN s.unique_visitors ELSE 0 END), 0)::int AS storefront_unique,
             COALESCE(SUM(CASE WHEN s.device_type = 'mobile' THEN s.page_views ELSE 0 END), 0)::int AS mobile_views,
             COALESCE(SUM(CASE WHEN s.device_type = 'desktop' THEN s.page_views ELSE 0 END), 0)::int AS desktop_views,
             COALESCE(SUM(CASE WHEN s.device_type = 'tablet' THEN s.page_views ELSE 0 END), 0)::int AS tablet_views
           FROM public.analytics_daily_stats s
           LEFT JOIN public.stores st ON st.store_id = s.store_id
           ${whereClause}`,
          params
        ),
        pool.query(
          `SELECT
             TO_CHAR(s.stat_date, 'YYYY-MM-DD') AS date,
             COALESCE(SUM(s.page_views), 0)::int AS views,
             COALESCE(SUM(s.unique_visitors), 0)::int AS unique_visitors,
             COALESCE(SUM(CASE WHEN s.page_type IN ('landing', 'marketing') THEN s.page_views ELSE 0 END), 0)::int AS platform_views,
             COALESCE(SUM(CASE WHEN s.page_type = 'storefront' THEN s.page_views ELSE 0 END), 0)::int AS storefront_views
           FROM public.analytics_daily_stats s
           LEFT JOIN public.stores st ON st.store_id = s.store_id
           ${whereClause}
           GROUP BY s.stat_date
           ORDER BY s.stat_date ASC
           LIMIT 60`,
          params
        ),
        pool.query(
          `SELECT
             s.page_path,
             s.page_type,
             COALESCE(SUM(s.page_views), 0)::int AS views,
             COALESCE(SUM(s.unique_visitors), 0)::int AS unique_visitors
           FROM public.analytics_daily_stats s
           LEFT JOIN public.stores st ON st.store_id = s.store_id
           ${whereClause}
           GROUP BY s.page_path, s.page_type
           ORDER BY views DESC
           LIMIT 20`,
          params
        ),
        pool.query(
          `SELECT
             st.store_id,
             st.business_name,
             st.store_slug,
             st.status,
             u.full_name AS owner_name,
             COALESCE(SUM(s.page_views), 0)::int AS views,
             COALESCE(SUM(s.unique_visitors), 0)::int AS unique_visitors,
             COALESCE(SUM(CASE WHEN s.device_type = 'mobile' THEN s.page_views ELSE 0 END), 0)::int AS mobile_views,
             COALESCE(SUM(CASE WHEN s.device_type = 'desktop' THEN s.page_views ELSE 0 END), 0)::int AS desktop_views,
             TO_CHAR(MAX(s.stat_date), 'YYYY-MM-DD') AS last_visited_date,
             COALESCE(ord.orders_count, 0)::int AS orders_count
           FROM public.analytics_daily_stats s
           INNER JOIN public.stores st ON st.store_id = s.store_id
           LEFT JOIN public.users u ON u.user_id = st.owner_user_id
           LEFT JOIN (
             SELECT store_id, COUNT(*) AS orders_count
             FROM public.customer_orders
             GROUP BY store_id
           ) ord ON ord.store_id = st.store_id
           ${whereClause}
           GROUP BY st.store_id, st.business_name, st.store_slug, st.status, u.full_name, ord.orders_count
           ORDER BY views DESC, unique_visitors DESC`,
          params
        ),
        pool.query(
          `SELECT store_id, business_name, store_slug
           FROM public.stores
           ORDER BY business_name ASC`
        ),
      ]);

    const rt = realtimeRes.rows[0] || {};

    return res.status(200).json({
      success: true,
      data: {
        realtime: {
          active_visitors_5m: Number(rt.active_visitors_5m || 0),
          active_landing_5m: Number(rt.active_landing_5m || 0),
          active_storefront_5m: Number(rt.active_storefront_5m || 0),
        },
        summary: summaryRes.rows[0] || {},
        dailyTrend: trendRes.rows || [],
        pageBreakdown: pagesRes.rows || [],
        storeBreakdown: storesRes.rows || [],
        storesList: allStoresRes.rows || [],
      },
    });
  } catch (error) {
    console.error("Admin Analytics Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load admin analytics.",
    });
  }
};
