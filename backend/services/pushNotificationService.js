import webpush from "web-push";
import pool from "../config/db.js";
import { ensureUserSubscription } from "./subscriptionService.js";

let tableInitialized = false;
let vapidConfigured = false;

function configureVapid() {
  if (vapidConfigured) return true;

  const publicKey = String(process.env.VAPID_PUBLIC_KEY || "").trim();
  const privateKey = String(process.env.VAPID_PRIVATE_KEY || "").trim();
  const subject = String(
    process.env.VAPID_SUBJECT || "mailto:nrf.cartgalaxy@gmail.com"
  ).trim();

  if (!publicKey || !privateKey) {
    return false;
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

export function getVapidPublicKey() {
  return String(process.env.VAPID_PUBLIC_KEY || "").trim();
}

export async function ensurePushSubscriptionsTable() {
  if (tableInitialized) return;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.push_subscriptions (
      subscription_id SERIAL PRIMARY KEY,
      user_id TEXT NOT NULL,
      endpoint TEXT NOT NULL UNIQUE,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      user_agent TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_push_sub_user_id
      ON public.push_subscriptions (user_id);
  `);

  tableInitialized = true;
}

export async function saveUserPushSubscription(userId, subscription, userAgent = "") {
  await ensurePushSubscriptionsTable();
  const uid = String(userId);
  const endpoint = String(subscription?.endpoint || "").trim();
  const p256dh = String(subscription?.keys?.p256dh || "").trim();
  const auth = String(subscription?.keys?.auth || "").trim();

  if (!endpoint || !p256dh || !auth) {
    const err = new Error("Invalid push subscription payload.");
    err.statusCode = 400;
    throw err;
  }

  await pool.query(
    `INSERT INTO public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW())
     ON CONFLICT (endpoint) DO UPDATE SET
       user_id = EXCLUDED.user_id,
       p256dh = EXCLUDED.p256dh,
       auth = EXCLUDED.auth,
       user_agent = EXCLUDED.user_agent,
       updated_at = NOW()`,
    [uid, endpoint, p256dh, auth, String(userAgent || "").slice(0, 300)]
  );
}

export async function removeUserPushSubscription(userId, endpoint = null) {
  await ensurePushSubscriptionsTable();
  const uid = String(userId);

  if (endpoint) {
    await pool.query(
      `DELETE FROM public.push_subscriptions WHERE user_id = $1 AND endpoint = $2`,
      [uid, String(endpoint).trim()]
    );
  } else {
    await pool.query(
      `DELETE FROM public.push_subscriptions WHERE user_id = $1`,
      [uid]
    );
  }
}

export async function sendPushToUser(userId, payload) {
  try {
    if (!configureVapid()) {
      return;
    }

    await ensurePushSubscriptionsTable();
    const uid = String(userId);

    const subscription = await ensureUserSubscription(uid);
    if (!subscription.hasPushNotifications) {
      return;
    }

    // Respect user's Push Notifications toggle
    const prefRes = await pool.query(
      `SELECT push_notifications
       FROM public.user_preferences
       WHERE user_id::text = $1
       LIMIT 1`,
      [uid]
    );

    if (
      prefRes.rows.length > 0 &&
      prefRes.rows[0].push_notifications === false
    ) {
      return;
    }

    const subsRes = await pool.query(
      `SELECT subscription_id, endpoint, p256dh, auth
       FROM public.push_subscriptions
       WHERE user_id = $1`,
      [uid]
    );

    if (subsRes.rows.length === 0) return;

    const notificationPayload = JSON.stringify({
      title: payload?.title || "CartGalaxy",
      body: payload?.body || "",
      url: payload?.url || "/dashboard",
      tag: payload?.tag || "cartgalaxy-alert",
    });

    await Promise.all(
      subsRes.rows.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            notificationPayload
          );
        } catch (err) {
          if (err?.statusCode === 404 || err?.statusCode === 410) {
            await pool
              .query(
                `DELETE FROM public.push_subscriptions WHERE subscription_id = $1`,
                [sub.subscription_id]
              )
              .catch(() => {});
          } else {
            console.error("Web Push Send Error:", err?.message || err);
          }
        }
      })
    );
  } catch (error) {
    console.error("sendPushToUser Error:", error?.message || error);
  }
}
