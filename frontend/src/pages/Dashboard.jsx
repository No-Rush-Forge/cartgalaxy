import { useContext, useEffect, useState } from "react";
import axios from "axios";
import {
  LayoutDashboard,
  Store,
  ShoppingBag,
  CreditCard,
  User,
  LogOut,
  AlertTriangle,
} from "lucide-react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { DashboardHeader } from "@/components/userDashboard/DashboardHeader";
import { ProfileCard } from "@/components/userDashboard/ProfileCard";
import { BusinessInformationCard } from "@/components/userDashboard/BusinessInformationCard";
import { SubscriptionCard } from "@/components/userDashboard/SubscriptionCard";
import { StoreCard } from "@/components/userDashboard/StoreCard";
import { QuickActions } from "@/components/userDashboard/QuickActions";
import { ActivityCard } from "@/components/userDashboard/ActivityCard";
import { AuthContext } from "../context/AuthContext";
import Sidebar from "../components/SideBar";
import { MobileNavbar } from "../components/MobileNavbar";
import cartGalaxyLogo from "@/assets/cartgalaxy-logo.jpg";
import { useNavigate } from "react-router-dom";

const NAV_ITEMS = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard", active: true },
  { label: "My Store", icon: Store, href: "/store" },
  { label: "Orders", icon: ShoppingBag, href: "/orders" },
  { label: "Subscription", icon: CreditCard, href: "/subscription" },
  { label: "Profile", icon: User, href: "/profile" },
];

function SidebarContent({ onNavigate }) {

  const { domainName, logout } = useContext(AuthContext)

  return (
    <div className="flex h-full flex-col">
      <a
        href="/"
        className="flex items-center gap-2 px-1 font-display text-lg font-semibold tracking-tight text-ink dark:text-paper"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-0.5 ring-1 ring-ink/10 dark:ring-paper/15">
          <img
            src={cartGalaxyLogo}
            alt={`${domainName || "CartGalaxy"} logo`}
            className="h-full w-full object-contain"
          />
        </span>
        {domainName}
      </a>

      <nav className="mt-8 flex flex-1 flex-col gap-1">
        {NAV_ITEMS.map((item, i) => {
          const Icon = item.icon;
          return (
            <a
              key={i}
              href={item.href}
              onClick={onNavigate}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${item.active
                ? "bg-teal-500 text-white shadow-sm shadow-teal-700/20"
                : "text-ink/70 hover:bg-ink/5 dark:text-paper/70 dark:hover:bg-paper/10"
                }`}
            >
              <Icon className="h-4.5 w-4.5" strokeWidth={2.1} />
              {item.label}
            </a>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={() => {
          console.log(logout);
          logout()
        }}
        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink/60 transition-colors hover:bg-ink/5 hover:text-ink dark:text-paper/60 dark:hover:bg-paper/10 dark:hover:text-paper"
      >
        <LogOut className="h-4.5 w-4.5" strokeWidth={2.1} />
        Logout
      </button>
    </div>
  );
}

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, backendUrl, token } = useContext(AuthContext);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [store, setStore] = useState(null);
  const [storeLoading, setStoreLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [subscription, setSubscription] = useState(null);

  const hasStore = Boolean(store);

  useEffect(() => {
    let isMounted = true;

    const fetchMyStore = async () => {
      try {
        setStoreLoading(true);

        const response = await axios.get(
          `${backendUrl.replace(/\/$/, "")}/api/store/my-stores`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (!response.data.success) {
          throw new Error("Unable to retrieve your store.");
        }

        const stores = response.data.stores || [];

        if (isMounted) {
          if (stores.length > 0) {
            const actualStore = stores[0];

            const initials = actualStore.business_name
              ? actualStore.business_name
                .split(" ")
                .map((word) => word[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()
              : "";

            setStore({
  storeId: actualStore.store_id,
  name: actualStore.business_name || "",
  url: actualStore.store_slug || "",
  status:
    actualStore.status === "Published"
      ? "Live"
      : actualStore.status,
  isPublished: actualStore.status === "Published",
  logoInitials: initials,
  logoUrl: actualStore.logo_url || "",

  // Business information
  businessCategory: actualStore.business_category || "",
  phone: actualStore.phone || "",
  email: actualStore.email || "",
  shortDescription: actualStore.short_description || "",
  about: actualStore.about || "",
  address: actualStore.address || "",
  country: actualStore.country || "",
  state: actualStore.state || "",
  city: actualStore.city || "",
  postalCode: actualStore.postal_code || "",

  productsCount: actualStore.products_count ?? 0,
  ordersCount: actualStore.orders_count ?? 0,
  visitorsCount: actualStore.customers_count ?? 0,
});
          } else {
            setStore(null);
          }
        }
      } catch (error) {
        console.error("Dashboard Store Fetch Error:", error);

        if (isMounted) {
          setStore(null);
        }
      } finally {
        if (isMounted) {
          setStoreLoading(false);
        }
      }
    };

    if (backendUrl && token) {
      fetchMyStore();
    } else {
      setStoreLoading(false);
    }

    return () => {
      isMounted = false;
    };
  }, [backendUrl, token]);

useEffect(() => {
  let isMounted = true;

  const fetchProfile = async () => {
    try {
      setProfileLoading(true);

      const response = await axios.get(
        `${backendUrl.replace(/\/$/, "")}/api/users/profile`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.data.success) {
        throw new Error("Unable to retrieve your profile.");
      }

      const userProfile = response.data.user;

      if (isMounted) {
        setProfile({
  fullName: userProfile.full_name || "",
  email: userProfile.email || "",
  phone: userProfile.phone || "",
  dateOfBirth: userProfile.date_of_birth || "",
  gender: userProfile.gender || "",
});
      }
    } catch (error) {
      console.error("Dashboard Profile Fetch Error:", error);

      if (isMounted) {
        setProfile(null);
      }
    } finally {
      if (isMounted) {
        setProfileLoading(false);
      }
    }
  };

  if (backendUrl && token) {
    fetchProfile();
  } else {
    setProfileLoading(false);
  }

  return () => {
    isMounted = false;
  };
}, [backendUrl, token]);

  useEffect(() => {
    let isMounted = true;
    if (!backendUrl || !token) return undefined;

    axios
      .get(`${backendUrl.replace(/\/$/, "")}/api/subscriptions/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then(({ data }) => {
        if (isMounted && data?.success && data?.data?.subscription) {
          setSubscription(data.data.subscription);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [backendUrl, token]);

  const daysUntilExpiry =
    subscription?.expires_at && !subscription?.isFreeForever
      ? Math.ceil(
          (new Date(subscription.expires_at).getTime() - Date.now()) /
            (1000 * 60 * 60 * 24)
        )
      : null;
  const showExpiryAlert =
    subscription &&
    !subscription.isFreeForever &&
    (subscription.isExpired || (daysUntilExpiry !== null && daysUntilExpiry <= 15));

  return (
    <div className="min-h-screen bg-paper text-ink dark:bg-night dark:text-paper">
      <MobileNavbar onMenuClick={() => setMobileNavOpen(true)} />
      <div className="mx-auto flex max-w-[1400px]">
        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-ink/8 bg-paper/60 px-5 py-6 dark:border-paper/10 dark:bg-night/60 lg:flex">
          <Sidebar />
        </aside>

        {/* Mobile / tablet sidebar */}
        <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
          <SheetContent>
            <SidebarContent onNavigate={() => setMobileNavOpen(false)} />
          </SheetContent>
        </Sheet>

        {/* Content */}
        <main className="min-w-0 flex-1 px-4 pb-8 pt-0 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="sticky top-[63px] z-20 -mx-4 border-b border-ink/8 bg-paper px-4 pb-4 pt-4 dark:border-paper/10 dark:bg-night sm:-mx-8 sm:px-8 sm:pt-6 lg:top-0 lg:-mx-10 lg:px-10">
              <DashboardHeader
                userName={user?.full_name}
                plan={subscription?.plan_name || "Free Forever"}
                expiresAt={subscription?.expires_at || null}
                isFreeForever={subscription ? Boolean(subscription.isFreeForever) : true}
                isExpired={Boolean(subscription?.isExpired)}
                onPlanClick={() => navigate("/subscription")}
              />
            </div>

            {showExpiryAlert && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                  <span>
                    {subscription.isExpired ? (
                      <>
                        <strong>Your {subscription.plan_name} plan has expired.</strong>{" "}
                        Your storefront is now on the 10-product Free Forever tier (no auto-deduction). Renew manually whenever you&apos;re ready to restore your full catalog.
                      </>
                    ) : (
                      <>
                        <strong>Renewal reminder:</strong> Your{" "}
                        <strong>{subscription.plan_name}</strong> plan expires in{" "}
                        <strong>
                          {daysUntilExpiry <= 0 ? "less than 1 day" : `${daysUntilExpiry} day${daysUntilExpiry === 1 ? "" : "s"}`}
                        </strong>{" "}
                        ({new Date(subscription.expires_at).toLocaleDateString()}). No money is ever deducted automatically — renew manually before expiry to keep all products live.
                      </>
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/subscription")}
                  className="rounded-xl bg-teal-500 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-600"
                >
                  Renew Plan
                </button>
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-3 lg:items-stretch">
              {/* Row 1: Store Card + Profile Completion */}
              <div className="lg:col-span-2 [&>*]:h-full">
                {storeLoading ? (
                  <div className="flex h-full items-center justify-center rounded-2xl border border-ink/10 p-8 text-center dark:border-paper/10">
                    <p className="text-sm text-ink-light dark:text-paper/60">
                      Loading your store...
                    </p>
                  </div>
                ) : (
                  <StoreCard store={store} />
                )}
              </div>

              <div className="[&>*]:h-full">
                {profileLoading ? (
                  <div className="flex h-full items-center justify-center rounded-2xl border border-ink/10 p-6 dark:border-paper/10">
                    <p className="text-sm text-ink-light dark:text-paper/60">
                      Loading profile...
                    </p>
                  </div>
                ) : (
                  <ProfileCard
                    profile={profile || {}}
                    onCompleteProfile={() => navigate("/profile")}
                  />
                )}
              </div>

              {/* Row 2: Quick Actions + Subscription */}
              <div className="lg:col-span-2 [&>*]:h-full">
                <QuickActions hasStore={hasStore} />
              </div>

              <div className="[&>*]:h-full">
                <SubscriptionCard
                  subscription={{
                    plan: subscription?.isExpired
                      ? "Free Forever (Expired)"
                      : subscription?.plan_name || "Free Forever",
                    storesAllowed: 1,
                    productsAllowed:
                      subscription?.effectiveProductLimit ??
                      subscription?.product_limit ??
                      10,
                    status: subscription?.effectiveStatus || "Active",
                  }}
                  onViewPlans={() => navigate("/subscription")}
                />
              </div>

              {/* Row 3: Business Information + Recent Activity */}
              <div className="lg:col-span-2 [&>*]:h-full">
                <BusinessInformationCard store={store} />
              </div>

              <div className="[&>*]:h-full">
                <ActivityCard />
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}


export default Dashboard
