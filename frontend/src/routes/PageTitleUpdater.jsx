import { useContext, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { AuthContext } from "@/context/AuthContext";
import { setDocumentFavicon } from "@/utils/favicon";

const ROUTE_TITLES = {
  "/": "CartGalaxy | Build Your Online Store in Minutes",
  "/features": "Features | CartGalaxy",
  "/pricing": "Pricing | CartGalaxy",
  "/about": "About | CartGalaxy",
  "/contact": "Contact | CartGalaxy",
  "/login": "Login | CartGalaxy",
  "/signup": "Sign Up | CartGalaxy",
  "/forgot-password": "Forgot Password | CartGalaxy",
  "/reset-password": "Reset Password | CartGalaxy",
  "/dashboard": "Dashboard | CartGalaxy",
  "/store": "Store Management",
  "/checkout": "Checkout | CartGalaxy",
  "/profile": "Profile | CartGalaxy",
  "/subscription": "Subscriptions | CartGalaxy",
  "/orders": "Orders | CartGalaxy",
  "/customers": "Customers | CartGalaxy",
  "/admin": "Admin Overview | CartGalaxy",
  "/admin/users": "Admin Users | CartGalaxy",
  "/admin/stores": "Admin Stores | CartGalaxy",
  "/admin/subscriptions": "Admin Subscriptions | CartGalaxy",
  "/admin/activity": "Admin Activity | CartGalaxy",
  "/admin/moderation": "Image Safety Review | CartGalaxy",
  "/admin/settings": "Admin Settings | CartGalaxy",
  "/customer/login": "Customer Login | CartGalaxy",
  "/customer/signup": "Customer Sign Up | CartGalaxy",
  "/customer/forgot-password": "Customer Password Recovery | CartGalaxy",
  "/customer/orders": "My Orders | CartGalaxy",
  "/customer/address": "Saved Delivery Address | CartGalaxy",
  "/terms": "Terms of Service | CartGalaxy",
  "/privacy": "Privacy Policy | CartGalaxy",
  "/prohibited-items": "Prohibited Items Policy | CartGalaxy",
};

const MERCHANT_ROUTES = new Set([
  "/dashboard",
  "/store",
  "/orders",
  "/customers",
  "/subscription",
  "/profile",
]);

export function PageTitleUpdater() {
  const { pathname } = useLocation();
  const { storeLogoUrl } = useContext(AuthContext);

  useEffect(() => {
    if (pathname.startsWith("/store/")) {
      const slug = pathname.slice("/store/".length).split("/")[0];
      if (slug) {
        document.title = `${decodeURIComponent(slug)} | CartGalaxy`;
      }
      return;
    }

    document.title = ROUTE_TITLES[pathname] || "Page Not Found | CartGalaxy";
    setDocumentFavicon(MERCHANT_ROUTES.has(pathname) ? storeLogoUrl : "");
  }, [pathname, storeLogoUrl]);

  return null;
}
