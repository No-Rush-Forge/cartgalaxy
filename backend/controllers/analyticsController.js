import crypto from "crypto";
import pool from "../config/db.js";
import { ensureUserSubscription } from "../services/subscriptionService.js";

const ZERO_UUID = "00000000-0000-0000-0000-000000000000";
const BOT_REGEX =
  /bot|crawler|spider|crawling|headless|lighthouse|pingdom|uptimerobot|slurp|bingpreview|facebookexternalhit|whatsapp/i;

const isValidUUID = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value || ""
  );

const isValidIsoDate = (value) =>
  /^\d{4}-\d{2}-\d{2}$/.test(String(value || "").trim()) &&
  !Number.isNaN(new Date(`${String(value).trim()}T00:00:00Z`).getTime());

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
      let slugToLookup = storeSlug || "";
      if (!slugToLookup && cleanPath.startsWith("/store/")) {
        const rawSlug = cleanPath.slice("/store/".length).split("/")[0] || "";
        try {
          slugToLookup = decodeURIComponent(rawSlug);
        } catch {
          slugToLookup = rawSlug;
        }
      }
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
      if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
        return res.status(400).json({
          success: false,
          message: "Invalid custom date range.",
        });
      }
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

// GET /api/store/analytics (Store Owner - scoped to owner_user_id)
export const getStoreOwnerAnalytics = async (req, res) => {
  try {
    await ensureAnalyticsSchema();

    const ownerUserId = req.user?.user_id;
    if (!ownerUserId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const subscription = await ensureUserSubscription(ownerUserId);
    if (!subscription.hasAnalyticsAccess) {
      return res.status(403).json({
        success: false,
        locked: true,
        currentPlan: subscription.plan_name || "Free Forever",
        message: "Store Analytics & Sales Insights is available on Paid Plans.",
      });
    }

    const requestedStoreId = String(req.query.storeId || "").trim();
    if (
      requestedStoreId &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        requestedStoreId
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid storeId.",
      });
    }

    const storeRes = await pool.query(
      `SELECT
         s.store_id,
         s.business_name,
         s.store_slug,
         s.status,
         COALESCE(ss.currency, 'INR') AS currency
       FROM public.stores s
       LEFT JOIN public.store_settings ss ON ss.store_id = s.store_id
       WHERE s.owner_user_id = $1
         AND ($2::uuid IS NULL OR s.store_id = $2::uuid)
       ORDER BY s.created_at ASC
       LIMIT 1`,
      [ownerUserId, requestedStoreId || null]
    );

    if (storeRes.rows.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          hasStore: false,
        },
      });
    }

    const store = storeRes.rows[0];
    const {
      range = "7d",
      startDate = "",
      endDate = "",
      deviceType = "all",
    } = req.query;

    const trafficConditions = [`s.store_id = $1`, `s.page_type = 'storefront'`];
    const trafficParams = [store.store_id];

    const orderConditions = [`o.store_id = $1`];
    const orderParams = [store.store_id];

    if (range === "today") {
      trafficConditions.push(`s.stat_date = CURRENT_DATE`);
      orderConditions.push(`o.created_at::date = CURRENT_DATE`);
    } else if (range === "7d") {
      trafficConditions.push(`s.stat_date >= CURRENT_DATE - INTERVAL '6 days'`);
      orderConditions.push(`o.created_at::date >= CURRENT_DATE - INTERVAL '6 days'`);
    } else if (range === "30d") {
      trafficConditions.push(`s.stat_date >= CURRENT_DATE - INTERVAL '29 days'`);
      orderConditions.push(`o.created_at::date >= CURRENT_DATE - INTERVAL '29 days'`);
    } else if (range === "custom" && startDate && endDate) {
      if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
        return res.status(400).json({
          success: false,
          message: "Invalid custom date range.",
        });
      }
      trafficParams.push(startDate, endDate);
      trafficConditions.push(
        `s.stat_date BETWEEN $${trafficParams.length - 1}::date AND $${trafficParams.length}::date`
      );
      orderParams.push(startDate, endDate);
      orderConditions.push(
        `o.created_at::date BETWEEN $${orderParams.length - 1}::date AND $${orderParams.length}::date`
      );
    }

    if (["mobile", "desktop", "tablet"].includes(deviceType)) {
      trafficParams.push(deviceType);
      trafficConditions.push(`s.device_type = $${trafficParams.length}`);
    }

    const trafficWhere = `WHERE ${trafficConditions.join(" AND ")}`;
    const orderWhere = `WHERE ${orderConditions.join(" AND ")}`;

    const [
      realtimeRes,
      trafficSummaryRes,
      trendRes,
      ordersSummaryRes,
      paymentBreakdownRes,
      topProductsRes,
    ] = await Promise.all([
      pool.query(
        `SELECT COUNT(DISTINCT visitor_key)::int AS active_visitors_5m
         FROM public.analytics_daily_visitors
         WHERE store_key = $1
           AND last_seen_at >= NOW() - INTERVAL '5 minutes'`,
        [store.store_id]
      ),
      pool.query(
        `SELECT
           COALESCE(SUM(s.page_views), 0)::int AS total_views,
           COALESCE(SUM(s.unique_visitors), 0)::int AS unique_visitors,
           COALESCE(SUM(CASE WHEN s.device_type = 'mobile' THEN s.page_views ELSE 0 END), 0)::int AS mobile_views,
           COALESCE(SUM(CASE WHEN s.device_type = 'desktop' THEN s.page_views ELSE 0 END), 0)::int AS desktop_views,
           COALESCE(SUM(CASE WHEN s.device_type = 'tablet' THEN s.page_views ELSE 0 END), 0)::int AS tablet_views
         FROM public.analytics_daily_stats s
         ${trafficWhere}`,
        trafficParams
      ),
      pool.query(
        `SELECT
           TO_CHAR(s.stat_date, 'YYYY-MM-DD') AS date,
           COALESCE(SUM(s.page_views), 0)::int AS views,
           COALESCE(SUM(s.unique_visitors), 0)::int AS unique_visitors
         FROM public.analytics_daily_stats s
         ${trafficWhere}
         GROUP BY s.stat_date
         ORDER BY s.stat_date ASC
         LIMIT 60`,
        trafficParams
      ),
      pool.query(
        `SELECT
           COUNT(*)::int AS orders_count,
           COALESCE(SUM(o.total_amount), 0)::numeric(12,2) AS total_revenue,
           COALESCE(SUM(CASE WHEN o.fulfillment_type = 'delivery' THEN 1 ELSE 0 END), 0)::int AS delivery_orders,
           COALESCE(SUM(CASE WHEN o.fulfillment_type = 'pickup' THEN 1 ELSE 0 END), 0)::int AS pickup_orders
         FROM public.customer_orders o
         ${orderWhere}`,
        orderParams
      ),
      pool.query(
        `SELECT
           COALESCE(NULLIF(TRIM(o.payment_method), ''), 'Other') AS payment_method,
           COUNT(*)::int AS orders_count,
           COALESCE(SUM(o.total_amount), 0)::numeric(12,2) AS revenue
         FROM public.customer_orders o
         ${orderWhere}
         GROUP BY COALESCE(NULLIF(TRIM(o.payment_method), ''), 'Other')
         ORDER BY orders_count DESC`,
        orderParams
      ),
      pool.query(
        `SELECT
           COALESCE(oi.product_name, 'Product') AS product_name,
           COALESCE(SUM(oi.quantity), 0)::int AS units_sold,
           COALESCE(SUM(oi.line_total), 0)::numeric(12,2) AS revenue
         FROM public.customer_order_items oi
         INNER JOIN public.customer_orders o ON o.order_id = oi.order_id
         ${orderWhere}
         GROUP BY COALESCE(oi.product_name, 'Product')
         ORDER BY units_sold DESC, revenue DESC
         LIMIT 10`,
        orderParams
      ),
    ]);

    const traffic = trafficSummaryRes.rows[0] || {};
    const orders = ordersSummaryRes.rows[0] || {};
    const uniqueVisitors = Number(traffic.unique_visitors || 0);
    const ordersCount = Number(orders.orders_count || 0);
    const totalRevenue = Number(orders.total_revenue || 0);

    const conversionRate =
      uniqueVisitors > 0
        ? Number(((ordersCount / uniqueVisitors) * 100).toFixed(1))
        : 0;
    const avgOrderValue =
      ordersCount > 0 ? Number((totalRevenue / ordersCount).toFixed(2)) : 0;

    return res.status(200).json({
      success: true,
      data: {
        hasStore: true,
        store: {
          store_id: store.store_id,
          business_name: store.business_name,
          store_slug: store.store_slug,
          status: store.status,
          currency: store.currency,
        },
        realtime: {
          active_visitors_5m: Number(
            realtimeRes.rows[0]?.active_visitors_5m || 0
          ),
        },
        traffic: {
          total_views: Number(traffic.total_views || 0),
          unique_visitors: uniqueVisitors,
          mobile_views: Number(traffic.mobile_views || 0),
          desktop_views: Number(traffic.desktop_views || 0),
          tablet_views: Number(traffic.tablet_views || 0),
        },
        sales: {
          orders_count: ordersCount,
          total_revenue: totalRevenue,
          avg_order_value: avgOrderValue,
          conversion_rate: conversionRate,
          delivery_orders: Number(orders.delivery_orders || 0),
          pickup_orders: Number(orders.pickup_orders || 0),
        },
        dailyTrend: trendRes.rows || [],
        paymentBreakdown: paymentBreakdownRes.rows || [],
        topProducts: topProductsRes.rows || [],
      },
    });
  } catch (error) {
    console.error("Store Owner Analytics Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load store analytics.",
    });
  }
};
