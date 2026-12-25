import { useContext, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { AuthContext } from "@/context/AuthContext";
import { setDocumentFavicon } from "@/utils/favicon";
import { applyRouteSeo } from "@/utils/seo";
import { initAnalytics, trackInternalPageView, trackPageView } from "@/utils/analytics";

const PUBLIC_ROUTE_SEO = {
  "/": {
    title: "CartGalaxy | Free Online Store Builder for Small Businesses",
    description:
      "Turn your Instagram or WhatsApp side hustle into a real online storefront in minutes. Start free forever with 10 products — built for students, homemakers, working professionals & local shops.",
    keywords:
      "free online store builder India, WhatsApp store builder, Instagram bio store link, small business website, CartGalaxy, zero commission ecommerce, QR code shop link",
  },
  "/features": {
    title: "Features | WhatsApp Orders, QR Store Link & Themes — CartGalaxy",
    description:
      "Explore CartGalaxy features: custom store URL & QR code, WhatsApp & dashboard order tracking, delivery & pickup settings, Cash/UPI/Bank/COD payments, and AI image safety.",
    keywords:
      "CartGalaxy features, WhatsApp order management, store QR code generator, offline payment storefront, small business catalog builder",
  },
  "/pricing": {
    title: "Pricing | Free Forever & Affordable Plans from ₹99/mo — CartGalaxy",
    description:
      "Start with 10 products free forever, claim a one-time 30-day free trial for 50 products, or upgrade from ₹99/month. Zero payment gateway fees and no auto-deduction.",
    keywords:
      "CartGalaxy pricing, free online store 10 products, low cost website India, affordable ecommerce builder ₹99, no auto deduction subscription",
  },
  "/about": {
    title: "About CartGalaxy | Built by No Rush Forge for Small Businesses",
    description:
      "Learn how CartGalaxy by No Rush Forge helps neighbourhood shops, students, homemakers, and creators go online in minutes without coding or expensive agencies.",
    keywords:
      "About CartGalaxy, No Rush Forge, small business digitization India, zero code storefront",
  },
  "/contact": {
    title: "Contact CartGalaxy | Support & Onboarding Help",
    description:
      "Have questions before launching your online store? Reach CartGalaxy support at nrf.cartgalaxy@gmail.com or +91 77086 01924 (7:00 AM – 11:00 PM IST).",
    keywords:
      "Contact CartGalaxy, CartGalaxy support, No Rush Forge contact, online store help",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "Do I need a payment gateway or coding skills to start?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "No. CartGalaxy requires zero code and zero payment gateway setup. Customers pay via Cash, UPI, Bank Transfer, or COD directly with you.",
          },
        },
        {
          "@type": "Question",
          name: "How do I receive orders from customers?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Every placed order is saved immediately in your CartGalaxy Orders dashboard and can also be sent straight to your WhatsApp with all item and delivery details.",
          },
        },
      ],
    },
  },
  "/terms": {
    title: "Terms of Service | CartGalaxy",
    description: "Terms of Service for CartGalaxy, operated by No Rush Forge.",
    keywords: "CartGalaxy terms of service, No Rush Forge terms",
  },
  "/privacy": {
    title: "Privacy Policy | CartGalaxy",
    description: "Privacy Policy explaining how CartGalaxy protects your account and store data.",
    keywords: "CartGalaxy privacy policy, No Rush Forge privacy",
  },
  "/prohibited-items": {
    title: "Prohibited Items & Content Safety Policy | CartGalaxy",
    description: "Content safety and prohibited items policy for CartGalaxy storefronts.",
    keywords: "CartGalaxy prohibited items, storefront safety policy",
  },
};

const PRIVATE_ROUTE_TITLES = {
  "/login": "Login | CartGalaxy",
  "/signup": "Sign Up | CartGalaxy",
  "/forgot-password": "Forgot Password | CartGalaxy",
  "/reset-password": "Reset Password | CartGalaxy",
  "/dashboard": "Dashboard | CartGalaxy",
  "/store": "Store Management | CartGalaxy",
  "/checkout": "Checkout | CartGalaxy",
  "/profile": "Profile | CartGalaxy",
  "/subscription": "Subscriptions | CartGalaxy",
  "/orders": "Orders | CartGalaxy",
  "/customers": "Customers | CartGalaxy",
  "/analytics": "Store Analytics | CartGalaxy",
  "/admin": "Admin Overview | CartGalaxy",
  "/admin/analytics": "Admin Analytics | CartGalaxy",
  "/admin/users": "Admin Users | CartGalaxy",
  "/admin/stores": "Admin Stores | CartGalaxy",
  "/admin/subscriptions": "Admin Subscriptions | CartGalaxy",
  "/admin/subscriptions/plans": "Manage Subscription Plans | CartGalaxy",
  "/admin/activity": "Admin Activity | CartGalaxy",
  "/admin/moderation": "Image Safety Review | CartGalaxy",
  "/admin/settings": "Admin Settings | CartGalaxy",
  "/customer/login": "Customer Login | CartGalaxy",
  "/customer/signup": "Customer Sign Up | CartGalaxy",
  "/customer/forgot-password": "Customer Password Recovery | CartGalaxy",
  "/customer/orders": "My Orders | CartGalaxy",
  "/customer/address": "Saved Delivery Address | CartGalaxy",
};

const MERCHANT_ROUTES = new Set([
  "/dashboard",
  "/store",
  "/orders",
  "/customers",
  "/analytics",
  "/subscription",
  "/profile",
]);

export function PageTitleUpdater() {
  const { pathname, search } = useLocation();
  const { storeLogoUrl } = useContext(AuthContext);

  useEffect(() => {
    initAnalytics();
  }, []);

  useEffect(() => {
    if (pathname.startsWith("/store/")) {
      const slug = pathname.slice("/store/".length).split("/")[0];
      if (slug) {
        try {
          document.title = `${decodeURIComponent(slug)} | CartGalaxy`;
        } catch {
          document.title = `${slug} | CartGalaxy`;
        }
      }
      trackPageView(`${pathname}${search}`, document.title);
      return;
    }

    const publicSeo = PUBLIC_ROUTE_SEO[pathname];
    if (publicSeo) {
      applyRouteSeo({
        ...publicSeo,
        noIndex: false,
      });
    } else {
      applyRouteSeo({
        title: PRIVATE_ROUTE_TITLES[pathname] || "Page Not Found | CartGalaxy",
        noIndex: true,
      });
    }

    trackPageView(`${pathname}${search}`, document.title);
  }, [pathname, search]);

  useEffect(() => {
    trackInternalPageView(pathname);
  }, [pathname]);

  useEffect(() => {
    setDocumentFavicon(MERCHANT_ROUTES.has(pathname) ? storeLogoUrl : "");
  }, [pathname, storeLogoUrl]);

  return null;
}
