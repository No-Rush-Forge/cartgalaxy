import { Suspense, lazy, useEffect } from "react";
import { Routes, Route } from "react-router-dom";
import { Toaster, toast, useToasterStore } from "react-hot-toast";
import GlobalStyle from "./styles/GlobalStyle";
import { CustomerAuthProvider } from "./context/CustomerAuthContext";
import { PageTitleUpdater } from "./routes/PageTitleUpdater";

import ProtectedRoute from "./routes/ProtectedRoute";
import PublicRoute from "./routes/PublicRoute";
import AdminRoute from "./routes/AdminRoute";

import LandingPage from "./pages/Home";

const FeaturesPage = lazy(() =>
  import("./pages/MarketingPages").then((m) => ({ default: m.FeaturesPage }))
);
const PricingPage = lazy(() =>
  import("./pages/MarketingPages").then((m) => ({ default: m.PricingPage }))
);
const AboutPage = lazy(() =>
  import("./pages/MarketingPages").then((m) => ({ default: m.AboutPage }))
);
const ContactPage = lazy(() =>
  import("./pages/MarketingPages").then((m) => ({ default: m.ContactPage }))
);
const Login = lazy(() =>
  import("./pages/Login").then((m) => ({ default: m.Login }))
);
const Signup = lazy(() =>
  import("./pages/Signup").then((m) => ({ default: m.Signup }))
);
const ForgotPassword = lazy(() =>
  import("./pages/ForgotPassword").then((m) => ({ default: m.ForgotPassword }))
);
const ResetPassword = lazy(() => import("./pages/ResetPassword"));

const Dashboard = lazy(() => import("./pages/Dashboard"));
const StoreManagementPage = lazy(() => import("./pages/Store"));
const Profile = lazy(() =>
  import("./pages/Profile").then((m) => ({ default: m.Profile }))
);
const Subscriptions = lazy(() =>
  import("./pages/Subscriptions").then((m) => ({ default: m.Subscriptions }))
);
const Orders = lazy(() =>
  import("./pages/Orders").then((m) => ({ default: m.Orders }))
);
const Customers = lazy(() => import("./pages/Customers"));
const StoreAnalytics = lazy(() =>
  import("./pages/StoreAnalytics").then((m) => ({ default: m.StoreAnalytics }))
);

const StoreFront = lazy(() => import("./pages/StoreFront"));
const Checkout = lazy(() => import("./pages/Checkout"));

const AdminOverview = lazy(() =>
  import("@/pages/Admin/AdminOverview").then((m) => ({
    default: m.AdminOverview,
  }))
);
const AdminAnalytics = lazy(() =>
  import("@/pages/Admin/AdminAnalytics").then((m) => ({
    default: m.AdminAnalytics,
  }))
);
const AdminUsers = lazy(() =>
  import("@/pages/Admin/AdminUsers").then((m) => ({ default: m.AdminUsers }))
);
const AdminStores = lazy(() =>
  import("@/pages/Admin/AdminStores").then((m) => ({ default: m.AdminStores }))
);
const AdminSubscriptions = lazy(() =>
  import("@/pages/Admin/AdminSubscriptions").then((m) => ({
    default: m.AdminSubscriptions,
  }))
);
const AdminSubscriptionPlans = lazy(() =>
  import("@/pages/Admin/AdminSubscriptionPlans").then((m) => ({
    default: m.AdminSubscriptionPlans,
  }))
);
const AdminActivity = lazy(() =>
  import("@/pages/Admin/AdminActivity").then((m) => ({
    default: m.AdminActivity,
  }))
);
const AdminModeration = lazy(() =>
  import("@/pages/Admin/AdminModeration").then((m) => ({
    default: m.AdminModeration,
  }))
);
const AdminSettings = lazy(() =>
  import("@/pages/Admin/AdminSettings").then((m) => ({
    default: m.AdminSettings,
  }))
);

const CustomerLogin = lazy(() => import("./pages/customer/CustomerLogin"));
const CustomerSignup = lazy(() => import("./pages/customer/CustomerSignup"));
const CustomerForgotPassword = lazy(() =>
  import("./pages/customer/CustomerForgotPassword")
);
const CustomerOrders = lazy(() => import("./pages/customer/CustomerOrders"));
const CustomerAddress = lazy(() => import("./pages/customer/CustomerAddress"));
const LegalPolicy = lazy(() => import("./pages/LegalPolicy"));
const NotFound = lazy(() => import("./pages/NotFound"));

function RouteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper text-sm text-ink-light dark:bg-night dark:text-paper/60">
      Loading...
    </div>
  );
}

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
        <Suspense fallback={<RouteFallback />}>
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
        </Suspense>
      </CustomerAuthProvider>
    </>
  );
}

export default App;
