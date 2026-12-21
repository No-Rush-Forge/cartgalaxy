import { Fragment, useContext, useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import {
  LayoutDashboard,
  Store,
  ShoppingBag,
  CreditCard,
  User,
  UserStar,
  Users,
  BarChart3,
  Download,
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

  // {
  //   title: "Admin Panel",
  //   icon: UserStar,
  //   path: "/admin",
  // },
];

const Sidebar = ({ onNavigate }) => {
  const { domainName, logout, user, token, backendUrl } = useContext(AuthContext);
  const { canInstall, promptInstall } = usePwaInstall();
  const [hasAppInstall, setHasAppInstall] = useState(false);

  useEffect(() => {
    if (!backendUrl || !token) return;
    try {
      const cached = sessionStorage.getItem("cg_has_app_install");
      const cachedAt = Number(sessionStorage.getItem("cg_has_app_install_at") || 0);
      if (cached !== null && Date.now() - cachedAt < 60000) {
        setHasAppInstall(cached === "1");
        return;
      }
    } catch {
      // Ignore storage errors
    }

    axios
      .get(`${backendUrl}/api/subscriptions/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then(({ data }) => {
        const sub = data?.data?.subscription || data?.subscription;
        const allowed = Boolean(sub?.hasAppInstall);
        setHasAppInstall(allowed);
        try {
          sessionStorage.setItem("cg_has_app_install", allowed ? "1" : "0");
          sessionStorage.setItem("cg_has_app_install_at", String(Date.now()));
        } catch {
          // Ignore storage errors
        }
      })
      .catch(() => {});
  }, [backendUrl, token]);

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
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-0.5 ring-1 ring-ink/10 dark:ring-paper/15">
          <img
            src={cartGalaxyLogo}
            alt={`${domainName || "CartGalaxy"} logo`}
            className="h-full w-full object-contain"
          />
        </span>

        <p className="font-semibold">{domainName}</p>
      </div>

      {/* <nav className="mt-8 flex-1 space-y-2">
        {NAV_ITEMS.map((item, i) => (
          <Fragment key={i}>
            <NavLink
              to={item.path}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ease-out duration-300
                ${isActive
                  ? "bg-teal-500 text-white"
                  : "text-gray-600 hover:bg-teal-400 hover:text-white"
                }`
              }
            >
              <item.icon size={18} />
              {item.title}
            </NavLink>
          </Fragment>
        ))}
      </nav> */}

      <nav className="mt-8 flex-1 space-y-2">

        {/* Normal Navigation */}
        {NAV_ITEMS.map((item, i) => (
          <Fragment key={i}>
            <NavLink
              to={item.path}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ease-out duration-300 
          ${isActive
                  ? "bg-teal-500 text-white"
                  : "text-gray-600 hover:bg-teal-400 hover:text-white"
                }`
              }
            >
              <item.icon size={18} />
              {item.title}
            </NavLink>
          </Fragment>
        ))}

        {/* Admin Navigation - Only visible to admins */}
        {user?.role === "admin" && (
          <NavLink
            to="/admin"
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ease-out duration-300
        ${isActive
                ? "bg-teal-500 text-white"
                : "text-gray-600 hover:bg-teal-400 hover:text-white"
              }`
            }
          >
            <UserStar size={18} />
            Admin Panel
          </NavLink>
        )}

      </nav>

      {canInstall && (
        <button
          type="button"
          onClick={handleInstallClick}
          className="mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-teal-600 transition-colors hover:bg-teal-500/10 dark:text-teal-300 dark:hover:bg-teal-500/15"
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
            <Lock size={17} />
          )}
          Install App
        </button>
      )}

      <button
        type="button"
        onClick={logout}
        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink/70 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-paper/70 dark:hover:bg-red-500/10 dark:hover:text-red-400"
      >
        <LogOut size={18} />
        Logout
      </button>
    </div>
  );
};

export default Sidebar;
