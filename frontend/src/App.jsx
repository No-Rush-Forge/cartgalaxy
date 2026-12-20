import { useEffect } from "react";
import { Routes, Route } from "react-router-dom";
import { Toaster, toast, useToasterStore } from "react-hot-toast";
import GlobalStyle from "./styles/GlobalStyle";
import { CustomerAuthProvider } from "./context/CustomerAuthContext";
import { PageTitleUpdater } from "./routes/PageTitleUpdater";

import ProtectedRoute from "./routes/ProtectedRoute";
import PublicRoute from "./routes/PublicRoute";
import AdminRoute from "./routes/AdminRoute";

import LandingPage from "./pages/Home";
import {
  FeaturesPage,
  PricingPage,
  AboutPage,
  ContactPage,
} from "./pages/MarketingPages";
import { Login } from "./pages/Login";
import { Signup } from "./pages/Signup";
import { ForgotPassword } from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";

import Dashboard from "./pages/Dashboard";
import StoreManagementPage from "./pages/Store";
import { Profile } from "./pages/Profile";
import { Subscriptions } from "./pages/Subscriptions";
import { Orders } from "./pages/Orders";
import Customers from "./pages/Customers";
import { StoreAnalytics } from "./pages/StoreAnalytics";

import StoreFront from "./pages/StoreFront";
import Checkout from "./pages/Checkout";

import { AdminOverview } from "@/pages/Admin/AdminOverview";
import { AdminAnalytics } from "@/pages/Admin/AdminAnalytics";
import { AdminUsers } from "@/pages/Admin/AdminUsers";
import { AdminStores } from "@/pages/Admin/AdminStores";
import { AdminSubscriptions } from "@/pages/Admin/AdminSubscriptions";
import { AdminSubscriptionPlans } from "@/pages/Admin/AdminSubscriptionPlans";
import { AdminActivity } from "@/pages/Admin/AdminActivity";
import { AdminModeration } from "@/pages/Admin/AdminModeration";
import { AdminSettings } from "@/pages/Admin/AdminSettings";

import CustomerLogin from "./pages/customer/CustomerLogin";
import CustomerSignup from "./pages/customer/CustomerSignup";
import CustomerForgotPassword from "./pages/customer/CustomerForgotPassword";
import CustomerOrders from "./pages/customer/CustomerOrders";
import CustomerAddress from "./pages/customer/CustomerAddress";
import LegalPolicy from "./pages/LegalPolicy";
import NotFound from "./pages/NotFound";

const MAX_VISIBLE_TOASTS = 3;
const DEFAULT_TOAST_DURATION = 3500;

function AppToaster() {
  const { toasts } = useToasterStore();

  // Cap concurrent toasts so they never pile up on mobile
  useEffect(() => {
    const visible = toasts.filter((t) => t.visible);
    if (visible.length > MAX_VISIBLE_TOASTS) {
      visible
        .slice(MAX_VISIBLE_TOASTS)
        .forEach((t) => toast.dismiss(t.id));
    }
  }, [toasts]);

  // Safety auto-dismiss in case mobile touch triggers mouseenter pause
  useEffect(() => {
    const timers = toasts
      .filter(
        (t) =>
          t.visible &&
          t.type !== "loading" &&
          t.duration !== Infinity
      )
      .map((t) => {
        const limit = (t.duration || DEFAULT_TOAST_DURATION) + 800;
        const elapsed = Date.now() - t.createdAt;
        const remaining = Math.max(0, limit - elapsed);
        return setTimeout(() => toast.dismiss(t.id), remaining);
      });

    return () => timers.forEach(clearTimeout);
  }, [toasts]);

  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: DEFAULT_TOAST_DURATION,
      }}
    />
  );
}

function App() {
  // Silently wake up the Render backend once per browser session
  useEffect(() => {
    const backendUrl = import.meta.env.VITE_BACKEND_URL;
    if (!backendUrl) return;
    try {
      if (sessionStorage.getItem("cg_health_pinged")) return;
      sessionStorage.setItem("cg_health_pinged", "1");
    } catch {
      // Ignore storage errors
    }
    fetch(`${backendUrl}/api/health`, { method: "GET", keepalive: true }).catch(
      () => {}
    );
  }, []);

  return (
    <>
      <PageTitleUpdater />
      <AppToaster />
      <GlobalStyle />

      <CustomerAuthProvider>
        <Routes>
          {/* Public & Auth */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/terms" element={<LegalPolicy type="terms" />} />
          <Route path="/privacy" element={<LegalPolicy type="privacy" />} />
          <Route path="/prohibited-items" element={<LegalPolicy type="prohibited" />} />
          <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
          <Route path="/signup" element={<PublicRoute><Signup /></PublicRoute>} />
          <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
          <Route path="/reset-password" element={<ResetPassword />} />

          {/* Storefront & Checkout */}
          <Route path="/store/:businessName" element={<StoreFront />} />
          <Route path="/checkout" element={<Checkout />} />

          {/* Merchant Protected */}
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/store" element={<ProtectedRoute><StoreManagementPage /></ProtectedRoute>} />
          <Route path="/orders" element={<ProtectedRoute><Orders /></ProtectedRoute>} />
          <Route path="/customers" element={<ProtectedRoute><Customers /></ProtectedRoute>} />
          <Route path="/analytics" element={<ProtectedRoute><StoreAnalytics /></ProtectedRoute>} />
          <Route path="/subscription" element={<ProtectedRoute><Subscriptions /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />

          {/* Admin */}
          <Route path="/admin" element={<AdminRoute><AdminOverview /></AdminRoute>} />
          <Route path="/admin/analytics" element={<AdminRoute><AdminAnalytics /></AdminRoute>} />
          <Route path="/admin/users" element={<AdminRoute><AdminUsers /></AdminRoute>} />
          <Route path="/admin/stores" element={<AdminRoute><AdminStores /></AdminRoute>} />
          <Route path="/admin/subscriptions" element={<AdminRoute><AdminSubscriptions /></AdminRoute>} />
          <Route path="/admin/subscriptions/plans" element={<AdminRoute><AdminSubscriptionPlans /></AdminRoute>} />
          <Route path="/admin/activity" element={<AdminRoute><AdminActivity /></AdminRoute>} />
          <Route path="/admin/moderation" element={<AdminRoute><AdminModeration /></AdminRoute>} />
          <Route path="/admin/settings" element={<AdminRoute><AdminSettings /></AdminRoute>} />

          {/* Customer */}
          <Route path="/customer/login" element={<CustomerLogin />} />
          <Route path="/customer/signup" element={<CustomerSignup />} />
          <Route path="/customer/forgot-password" element={<CustomerForgotPassword />} />
          <Route path="/customer/orders" element={<CustomerOrders />} />
          <Route path="/customer/address" element={<CustomerAddress />} />

          {/* 404 Page Not Found */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </CustomerAuthProvider>
    </>
  );
}

export default App;
