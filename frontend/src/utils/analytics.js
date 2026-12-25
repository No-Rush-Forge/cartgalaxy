const GA_MEASUREMENT_ID = import.meta.env.VITE_GA_MEASUREMENT_ID?.trim();

let initialized = false;

function isProductionAnalyticsEnabled() {
  if (typeof window === "undefined") return false;
  if (!GA_MEASUREMENT_ID) return false;
  if (!import.meta.env.PROD) return false;

  const host = window.location.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host.includes("-git-dev-")
  ) {
    return false;
  }

  return true;
}

export function initAnalytics() {
  if (initialized || !isProductionAnalyticsEnabled()) return;

  initialized = true;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    window.dataLayer.push(arguments);
  };

  window.gtag("js", new Date());
  window.gtag("config", GA_MEASUREMENT_ID, {
    send_page_view: false,
  });

  if (!document.querySelector(`script[src*="googletagmanager.com/gtag/js"]`)) {
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(
      GA_MEASUREMENT_ID
    )}`;
    document.head.appendChild(script);
  }
}

export function trackPageView(pagePath, pageTitle) {
  if (!isProductionAnalyticsEnabled()) return;
  initAnalytics();

  if (typeof window.gtag !== "function") return;

  window.gtag("event", "page_view", {
    page_path: pagePath,
    page_location: window.location.href,
    page_title: pageTitle || document.title,
  });
}

export function trackEvent(eventName, params = {}) {
  if (!isProductionAnalyticsEnabled()) return;
  initAnalytics();

  if (typeof window.gtag !== "function") return;

  window.gtag("event", eventName, params);
}

const INTERNAL_MARKETING_ROUTES = new Set([
  "/features",
  "/pricing",
  "/about",
  "/contact",
  "/terms",
  "/privacy",
  "/prohibited-items",
]);

function getOrCreateVisitorId() {
  try {
    const key = "cg_visitor_id";
    let id = localStorage.getItem(key);
    if (!id) {
      id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return "anon";
  }
}

function detectDeviceType() {
  if (typeof window === "undefined") return "desktop";
  const ua = navigator.userAgent || "";
  if (/ipad|tablet/i.test(ua) || (window.innerWidth >= 768 && window.innerWidth < 1024 && /mobile/i.test(ua))) {
    return "tablet";
  }
  if (/mobi|android|iphone|ipod/i.test(ua) || window.innerWidth < 768) {
    return "mobile";
  }
  return "desktop";
}

export function trackInternalPageView(pathname) {
  if (typeof window === "undefined") return;
  const backendUrl = import.meta.env.VITE_BACKEND_URL;
  if (!backendUrl) return;

  const host = window.location.hostname.toLowerCase();
  if (host.includes("-git-dev-")) return;

  let pageType = null;
  let storeSlug = null;

  if (pathname === "/") {
    pageType = "landing";
  } else if (INTERNAL_MARKETING_ROUTES.has(pathname)) {
    pageType = "marketing";
  } else if (pathname.startsWith("/store/")) {
    pageType = "storefront";
    const rawSlug = pathname.slice("/store/".length).split("/")[0] || "";
    try {
      storeSlug = decodeURIComponent(rawSlug);
    } catch {
      storeSlug = rawSlug;
    }
  }

  if (!pageType) return;

  fetch(`${backendUrl}/api/analytics/track`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
    body: JSON.stringify({
      pagePath: pathname,
      pageType,
      storeSlug,
      visitorId: getOrCreateVisitorId(),
      deviceType: detectDeviceType(),
    }),
  }).catch(() => {});
}
