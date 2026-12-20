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
