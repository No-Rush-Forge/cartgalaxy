import { Fragment, useContext, useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { showConfirmToast } from "@/utils/confirmLogoutToast";
import {
  LayoutDashboard,
  Store,
  ShoppingBag,
  CreditCard,
  User,
  UserStar,
  Users,
  BarChart3,
  Lock,
  LogOut,
} from "lucide-react";
import { AuthContext } from "../context/AuthContext";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import cartGalaxyLogo from "@/assets/cartgalaxy-logo.jpg";

const NAV_ITEMS = [
  {
    title: "Dashboard",
    icon: LayoutDashboard,
    path: "/dashboard",
  },
  {
    title: "My Store",
    icon: Store,
    path: "/store",
  },
  {
    title: "Orders",
    icon: ShoppingBag,
    path: "/orders",
  },
  {
  title: "Customers",
  icon: Users,
  path: "/customers",
},
  {
    title: "Analytics",
    icon: BarChart3,
    path: "/analytics",
  },
  {
    title: "Subscription",
    icon: CreditCard,
    path: "/subscription",
  },
  {
    title: "Profile",
    icon: User,
    path: "/profile",
  },
];

const Sidebar = ({ onNavigate }) => {
  const navigate = useNavigate();
  const { domainName, logout, user, token, backendUrl, subscription, fetchSubscriptionData } =
    useContext(AuthContext);
  const { canInstall, promptInstall } = usePwaInstall();
  const hasAppInstall = Boolean(subscription?.hasAppInstall);

  useEffect(() => {
    if (!backendUrl || !token || subscription) return;
    fetchSubscriptionData?.();
  }, [backendUrl, token, subscription, fetchSubscriptionData]);

  const handleInstallClick = async () => {
    if (!hasAppInstall) {
      toast.error(
        "Install App is available on Free Trial and Paid Plans. Upgrade in Subscriptions."
      );
      return;
    }
    await promptInstall();
  };

  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex items-center gap-2.5 px-1">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-0.5 ring-1 ring-ink/10 dark:ring-paper/15">
          <img
            src={cartGalaxyLogo}
            alt={`${domainName || "CartGalaxy"} logo`}
            className="h-full w-full object-contain"
          />
        </span>

        <p className="font-display text-lg font-semibold leading-tight tracking-tight text-ink dark:text-paper">
          {domainName}
        </p>
      </div>

      <nav className="mt-8 flex flex-1 flex-col gap-1">

        {/* Normal Navigation */}
        {NAV_ITEMS.map((item, i) => (
          <Fragment key={i}>
            <NavLink
              to={item.path}
              onClick={(e) => {
                if (
                  typeof window !== "undefined" &&
                  window.__cgUnsavedStoreCreate &&
                  item.path !== "/store"
                ) {
                  e.preventDefault();
                  showConfirmToast({
                    id: "confirm-leave-store-create",
                    title: "Leave store creation?",
                    warning:
                      "You have unsaved entries or uploaded images. Leaving this screen will discard them.",
                    confirmLabel: "Leave Screen",
                    confirmVariant: "danger",
                    onConfirm: () => {
                      window.__cgUnsavedStoreCreate = false;
                      onNavigate?.();
                      navigate(item.path);
                    },
                  });
                  return;
                }
                onNavigate?.();
              }}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-teal-500 text-white shadow-sm shadow-teal-700/20"
                    : "text-ink/70 hover:bg-ink/5 dark:text-paper/70 dark:hover:bg-paper/10"
                }`
              }
            >
              <item.icon className="h-4.5 w-4.5 shrink-0" strokeWidth={2.1} />
              {item.title}
            </NavLink>
          </Fragment>
        ))}

      </nav>

      <div className="flex flex-col gap-1 border-t border-dashed border-ink/10 pt-3 dark:border-paper/10">
        {canInstall && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-teal-600 transition-colors hover:bg-teal-500/10 dark:text-teal-300 dark:hover:bg-teal-500/15"
            title={
              hasAppInstall
                ? "Install CartGalaxy App"
                : "Available on Free Trial and Paid Plans"
            }
          >
            {hasAppInstall ? (
              <img
                src={cartGalaxyLogo}
                alt="CartGalaxy"
                className="h-5 w-5 shrink-0 rounded-full bg-white object-contain p-0.5"
              />
            ) : (
              <Lock className="h-4.5 w-4.5 shrink-0" strokeWidth={2.1} />
            )}
            Install App
          </button>
        )}

        {/* Admin Navigation - Only visible to admins */}
        {String(user?.role || "").toLowerCase() === "admin" && (
          <NavLink
            to="/admin"
            onClick={(e) => {
              if (
                typeof window !== "undefined" &&
                window.__cgUnsavedStoreCreate
              ) {
                e.preventDefault();
                showConfirmToast({
                  id: "confirm-leave-store-create",
                  title: "Leave store creation?",
                  warning:
                    "You have unsaved entries or uploaded images. Leaving this screen will discard them.",
                  confirmLabel: "Leave Screen",
                  confirmVariant: "danger",
                  onConfirm: () => {
                    window.__cgUnsavedStoreCreate = false;
                    onNavigate?.();
                    navigate("/admin");
                  },
                });
                return;
              }
              onNavigate?.();
            }}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-teal-500 text-white shadow-sm shadow-teal-700/20"
                  : "text-ink/70 hover:bg-ink/5 dark:text-paper/70 dark:hover:bg-paper/10"
              }`
            }
          >
            <UserStar className="h-4.5 w-4.5 shrink-0" strokeWidth={2.1} />
            Admin Panel
          </NavLink>
        )}

        <button
          type="button"
          onClick={logout}
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink/70 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-paper/70 dark:hover:bg-red-500/10 dark:hover:text-red-400"
        >
          <LogOut className="h-4.5 w-4.5 shrink-0" strokeWidth={2.1} />
          Logout
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
