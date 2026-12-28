import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import {
  Eye,
  Users,
  ShoppingBag,
  IndianRupee,
  RefreshCw,
  Radio,
  Smartphone,
  Monitor,
  Store,
  Truck,
  PackageCheck,
  ExternalLink,
  Lock,
} from "lucide-react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import Sidebar from "@/components/SideBar";
import { MobileNavbar } from "@/components/MobileNavbar";
import { SummaryCard } from "@/components/SummaryCard";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/Skeleton";
import { AuthContext } from "@/context/AuthContext";

const RANGE_OPTIONS = [
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 Days" },
  { value: "30d", label: "Last 30 Days" },
  { value: "all", label: "All Time" },
  { value: "custom", label: "Custom" },
];

export function StoreAnalytics() {
  const { backendUrl, token } = useContext(AuthContext);
  const navigate = useNavigate();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [range, setRange] = useState("7d");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [deviceType, setDeviceType] = useState("all");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  const [hasStore, setHasStore] = useState(true);
  const [lockedByPlan, setLockedByPlan] = useState(false);
  const [currentPlanName, setCurrentPlanName] = useState("Free Forever");
  const [store, setStore] = useState(null);
  const [realtime, setRealtime] = useState({ active_visitors_5m: 0 });
  const [traffic, setTraffic] = useState({
    total_views: 0,
    unique_visitors: 0,
    mobile_views: 0,
    desktop_views: 0,
    tablet_views: 0,
  });
  const [sales, setSales] = useState({
    orders_count: 0,
    total_revenue: 0,
    avg_order_value: 0,
    conversion_rate: 0,
    delivery_orders: 0,
    pickup_orders: 0,
  });
  const [dailyTrend, setDailyTrend] = useState([]);
  const [paymentBreakdown, setPaymentBreakdown] = useState([]);
  const [topProducts, setTopProducts] = useState([]);

  const currency = store?.currency || "INR";

  const formatMoney = (amount) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(Number(amount || 0));

  const fetchAnalytics = useCallback(
    async ({ silent = false } = {}) => {
      if (!backendUrl || !token) return;
      if (range === "custom" && (!startDate || !endDate)) return;

      try {
        if (silent) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        const { data } = await axios.get(`${backendUrl}/api/store/analytics`, {
          params: {
            range,
            startDate: range === "custom" ? startDate : undefined,
            endDate: range === "custom" ? endDate : undefined,
            deviceType,
          },
          headers: { Authorization: `Bearer ${token}` },
        });

        if (data.success && data.data) {
          setLockedByPlan(false);
          setHasStore(Boolean(data.data.hasStore));
          setStore(data.data.store || null);
          setRealtime(data.data.realtime || { active_visitors_5m: 0 });
          setTraffic(data.data.traffic || {});
          setSales(data.data.sales || {});
          setDailyTrend(data.data.dailyTrend || []);
          setPaymentBreakdown(data.data.paymentBreakdown || []);
          setTopProducts(data.data.topProducts || []);
          setLastUpdated(new Date());
        }
      } catch (error) {
        if (error.response?.status === 403 && error.response?.data?.locked) {
          setLockedByPlan(true);
          setCurrentPlanName(error.response.data.currentPlan || "Free Forever");
        } else if (!silent) {
          toast.error(
            error.response?.data?.message || "Failed to load store analytics."
          );
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [backendUrl, token, range, startDate, endDate, deviceType]
  );

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const maxTrendViews = useMemo(
    () => Math.max(1, ...dailyTrend.map((d) => Number(d.views || 0))),
    [dailyTrend]
  );

  const totalDeviceViews =
    Number(traffic.mobile_views || 0) +
    Number(traffic.desktop_views || 0) +
    Number(traffic.tablet_views || 0);

  const mobilePct =
    totalDeviceViews > 0
      ? Math.round((Number(traffic.mobile_views || 0) / totalDeviceViews) * 100)
      : 0;

  const desktopPct =
    totalDeviceViews > 0
      ? Math.round((Number(traffic.desktop_views || 0) / totalDeviceViews) * 100)
      : 0;

  const tabletPct =
    totalDeviceViews > 0
      ? Math.round((Number(traffic.tablet_views || 0) / totalDeviceViews) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-paper text-ink dark:bg-night dark:text-paper">
      <MobileNavbar
        onMenuClick={() => setMobileNavOpen(true)}
        subtitle="Store Analytics"
      />

      <div className="mx-auto flex max-w-[1400px]">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-ink/8 bg-paper/60 px-5 py-6 dark:border-paper/10 dark:bg-night/60 lg:flex">
          <Sidebar />
        </aside>

        <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
          <SheetContent>
            <Sidebar onNavigate={() => setMobileNavOpen(false)} />
          </SheetContent>
        </Sheet>

        <main className="min-w-0 flex-1 px-4 pb-10 pt-0 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-6xl space-y-6">
            {/* Sticky Header */}
            <div className="sticky top-[63px] z-20 -mx-4 border-b border-ink/8 bg-paper px-4 pb-4 pt-4 dark:border-paper/10 dark:bg-night sm:-mx-8 sm:px-8 sm:pt-6 lg:top-0 lg:-mx-10 lg:px-10">
              <div className="flex flex-wrap items-start justify-between gap-3 sm:items-center">
                <div>
                  <h1 className="font-display text-2xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
                    Store Analytics
                  </h1>
                  <p className="mt-1 text-xs text-ink-light dark:text-paper/65 sm:text-sm">
                    {store?.business_name
                      ? `Real-time visitors, orders, and top products for ${store.business_name}.`
                      : "Track your storefront visitors, conversion rate, and sales insights."}
                  </p>
                </div>

                {hasStore && (
                  <div className="flex items-center gap-2">
                    {store?.store_slug && (
                      <a
                        href={`/store/${encodeURIComponent(store.store_slug)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-ink/10 px-3 py-2 text-xs font-medium text-ink transition hover:bg-ink/5 dark:border-paper/15 dark:text-paper dark:hover:bg-paper/10"
                      >
                        View Store
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => fetchAnalytics({ silent: true })}
                      disabled={refreshing}
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                      />
                      Refresh
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {!loading && lockedByPlan ? (
              <SectionCard
                title="Paid Plan Feature"
                description="Store Analytics & Sales Insights is available exclusively on Paid Plans."
              >
                <div className="flex flex-col items-start gap-4 py-2">
                  <div className="flex items-start gap-3 text-sm text-ink-light dark:text-paper/75">
                    <Lock className="mt-0.5 h-5 w-5 shrink-0 text-teal-500" />
                    <p>
                      You are currently on <strong>{currentPlanName}</strong>.
                      Upgrade to any paid plan to unlock live storefront
                      visitors, conversion rate, revenue insights, and top
                      selling products.
                    </p>
                  </div>
                  <Button onClick={() => navigate("/subscription")}>
                    View Paid Plans
                  </Button>
                </div>
              </SectionCard>
            ) : !loading && !hasStore ? (
              <SectionCard
                title="Create Your Store First"
                description="Once your storefront is created, you'll see live visitors, order conversions, and top selling products here."
              >
                <div className="flex flex-col items-start gap-4 py-2">
                  <div className="flex items-center gap-3 text-sm text-ink-light dark:text-paper/70">
                    <Store className="h-5 w-5 text-teal-500" />
                    <span>You haven&apos;t set up your store yet.</span>
                  </div>
                  <Button onClick={() => navigate("/store")}>
                    Go to My Store
                  </Button>
                </div>
              </SectionCard>
            ) : (
              <>
                {/* Live Visitors Banner */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 px-5 py-4">
                  <div className="flex items-center gap-3">
                    <span className="relative flex h-3 w-3">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" />
                    </span>
                    <div>
                      <p className="flex items-center gap-2 text-sm font-semibold text-ink dark:text-paper">
                        <Radio className="h-4 w-4 text-emerald-500" />
                        Live Storefront Visitors (Last 5 Minutes):{" "}
                        <span className="font-mono text-base text-emerald-600 dark:text-emerald-400">
                          {realtime.active_visitors_5m}
                        </span>
                      </p>
                      <p className="text-xs text-ink-light dark:text-paper/60">
                        Shoppers currently browsing your store link
                      </p>
                    </div>
                  </div>
                  {lastUpdated && (
                    <p className="text-xs text-ink-light dark:text-paper/55">
                      Last synced {lastUpdated.toLocaleTimeString()}
                    </p>
                  )}
                </div>

                {/* Filters */}
                <SectionCard
                  title="Filters"
                  description="Filter your store performance by date range and device."
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                      {RANGE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setRange(opt.value)}
                          className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                            range === opt.value
                              ? "bg-teal-500 text-white shadow-sm"
                              : "border border-ink/10 bg-paper text-ink/75 hover:bg-ink/5 dark:border-paper/10 dark:bg-night dark:text-paper/75 dark:hover:bg-paper/10"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <select
                      value={deviceType}
                      onChange={(e) => setDeviceType(e.target.value)}
                      className="rounded-xl border border-ink/10 bg-paper px-3 py-2 text-xs font-medium text-ink dark:border-paper/15 dark:bg-night dark:text-paper"
                    >
                      <option value="all">All Devices</option>
                      <option value="mobile">Mobile</option>
                      <option value="desktop">Desktop</option>
                      <option value="tablet">Tablet</option>
                    </select>
                  </div>

                  {range === "custom" && (
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="rounded-xl border border-ink/10 bg-paper px-3 py-2 text-xs text-ink dark:border-paper/15 dark:bg-night dark:text-paper"
                      />
                      <span className="text-xs text-ink-light dark:text-paper/60">
                        to
                      </span>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="rounded-xl border border-ink/10 bg-paper px-3 py-2 text-xs text-ink dark:border-paper/15 dark:bg-night dark:text-paper"
                      />
                    </div>
                  )}
                </SectionCard>

                {/* KPI Summary Cards */}
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  <SummaryCard
                    icon={Eye}
                    title="Total Store Views"
                    value={
                      loading
                        ? <Skeleton className="h-7 w-20" />
                        : Number(traffic.total_views || 0).toLocaleString()
                    }
                  />
                  <SummaryCard
                    icon={Users}
                    title="Unique Visitors"
                    value={
                      loading
                        ? <Skeleton className="h-7 w-20" />
                        : Number(traffic.unique_visitors || 0).toLocaleString()
                    }
                  />
                  <SummaryCard
                    icon={ShoppingBag}
                    title="Orders Placed"
                    value={
                      loading
                        ? <Skeleton className="h-7 w-16" />
                        : Number(sales.orders_count || 0).toLocaleString()
                    }
                    subtitle={
                      loading
                        ? ""
                        : `${sales.conversion_rate || 0}% visitor conversion`
                    }
                  />
                  <SummaryCard
                    icon={IndianRupee}
                    title="Total Revenue"
                    value={loading ? <Skeleton className="h-7 w-24" /> : formatMoney(sales.total_revenue)}
                    subtitle={
                      loading
                        ? ""
                        : `Avg. order ${formatMoney(sales.avg_order_value)}`
                    }
                  />
                </div>

                {/* Device Breakdown & Daily Trend */}
                <div className="grid gap-6 lg:grid-cols-3">
                  <SectionCard
                    title="Visitor Devices"
                    description="Where your customers browse from"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2 text-ink dark:text-paper">
                          <Smartphone className="h-4 w-4 text-teal-500" />
                          Mobile
                        </span>
                        <span className="font-mono font-semibold text-ink dark:text-paper">
                          {Number(traffic.mobile_views || 0).toLocaleString()} (
                          {mobilePct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-ink/10 dark:bg-paper/10">
                        <div
                          className="h-full rounded-full bg-teal-500 transition-all"
                          style={{ width: `${mobilePct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2 text-ink dark:text-paper">
                          <Monitor className="h-4 w-4 text-indigo-500" />
                          Desktop
                        </span>
                        <span className="font-mono font-semibold text-ink dark:text-paper">
                          {Number(traffic.desktop_views || 0).toLocaleString()} (
                          {desktopPct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-ink/10 dark:bg-paper/10">
                        <div
                          className="h-full rounded-full bg-indigo-500 transition-all"
                          style={{ width: `${desktopPct}%` }}
                        />
                      </div>

                      {Number(traffic.tablet_views || 0) > 0 && (
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-ink-light dark:text-paper/70">
                            Tablet
                          </span>
                          <span className="font-mono font-semibold text-ink dark:text-paper">
                            {Number(traffic.tablet_views || 0).toLocaleString()} (
                            {tabletPct}%)
                          </span>
                        </div>
                      )}
                    </div>
                  </SectionCard>

                  <SectionCard
                    className="lg:col-span-2"
                    title="Daily Store Views"
                    description="Daily storefront traffic for the selected period"
                  >
                    {dailyTrend.length === 0 ? (
                      <p className="py-8 text-center text-sm text-ink-light dark:text-paper/60">
                        No storefront visits recorded for this period yet. Share
                        your store link on WhatsApp &amp; Instagram to start
                        tracking!
                      </p>
                    ) : (
                      <div className="flex h-44 items-end gap-2 overflow-x-auto pb-2 pt-4">
                        {dailyTrend.map((day) => {
                          const views = Number(day.views || 0);
                          const heightPct = Math.max(
                            8,
                            Math.round((views / maxTrendViews) * 100)
                          );
                          return (
                            <div
                              key={day.date}
                              className="flex min-w-[38px] flex-1 flex-col items-center gap-1.5"
                              title={`${day.date}: ${views} views (${day.unique_visitors} unique)`}
                            >
                              <span className="font-mono text-[10px] font-semibold text-ink-light dark:text-paper/65">
                                {views}
                              </span>
                              <div className="flex h-28 w-full items-end justify-center">
                                <div
                                  className="w-full max-w-[28px] rounded-t-lg bg-teal-500/85 transition-all hover:bg-teal-500"
                                  style={{ height: `${heightPct}%` }}
                                />
                              </div>
                              <span className="text-[10px] text-ink-light dark:text-paper/55">
                                {day.date.slice(5)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </SectionCard>
                </div>

                {/* Fulfillment & Payment Insights */}
                <div className="grid gap-6 lg:grid-cols-2">
                  <SectionCard
                    title="Fulfillment Split"
                    description="Delivery vs Store Pickup orders"
                  >
                    <div className="grid grid-cols-2 gap-4">
                      <div className="rounded-xl border border-ink/10 p-4 dark:border-paper/10">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-light dark:text-paper/60">
                          <Truck className="h-4 w-4 text-teal-500" />
                          Delivery
                        </div>
                        <p className="mt-2 font-mono text-2xl font-semibold text-ink dark:text-paper">
                          {Number(sales.delivery_orders || 0).toLocaleString()}
                        </p>
                      </div>

                      <div className="rounded-xl border border-ink/10 p-4 dark:border-paper/10">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-light dark:text-paper/60">
                          <PackageCheck className="h-4 w-4 text-indigo-500" />
                          Store Pickup
                        </div>
                        <p className="mt-2 font-mono text-2xl font-semibold text-ink dark:text-paper">
                          {Number(sales.pickup_orders || 0).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </SectionCard>

                  <SectionCard
                    title="Payment Methods"
                    description="How customers prefer to pay"
                  >
                    {paymentBreakdown.length === 0 ? (
                      <p className="py-6 text-center text-sm text-ink-light dark:text-paper/60">
                        No orders in this period yet.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {paymentBreakdown.map((pm) => (
                          <div
                            key={pm.payment_method}
                            className="flex items-center justify-between rounded-xl border border-ink/8 px-4 py-2.5 text-sm dark:border-paper/10"
                          >
                            <span className="font-medium capitalize text-ink dark:text-paper">
                              {pm.payment_method}
                            </span>
                            <span className="font-mono text-xs text-ink-light dark:text-paper/70">
                              {pm.orders_count} order
                              {pm.orders_count === 1 ? "" : "s"} ·{" "}
                              <strong className="text-ink dark:text-paper">
                                {formatMoney(pm.revenue)}
                              </strong>
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </SectionCard>
                </div>

                {/* Top Selling Products */}
                <SectionCard
                  title="Top Selling Products"
                  description="Best-performing items by units sold and revenue."
                >
                  {topProducts.length === 0 ? (
                    <p className="py-6 text-center text-sm text-ink-light dark:text-paper/60">
                      No product sales recorded in this period yet.
                    </p>
                  ) : (
                    <div className="max-h-[480px] overflow-auto">
                      <table className="w-full min-w-[460px] text-left text-sm">
                        <thead className="sticky top-0 z-10 bg-white dark:bg-night-card">
                          <tr className="border-b border-ink/10 text-xs uppercase tracking-wider text-ink-light dark:border-paper/10 dark:text-paper/55">
                            <th className="pb-3 pr-4">Product</th>
                            <th className="pb-3 pr-4 text-right">Units Sold</th>
                            <th className="pb-3 text-right">Revenue</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-ink/8 dark:divide-paper/8">
                          {topProducts.map((item) => (
                            <tr key={item.product_name}>
                              <td className="py-2.5 pr-4 font-medium text-ink dark:text-paper">
                                {item.product_name}
                              </td>
                              <td className="py-2.5 pr-4 text-right font-mono text-ink dark:text-paper">
                                {Number(item.units_sold || 0).toLocaleString()}
                              </td>
                              <td className="py-2.5 text-right font-mono font-semibold text-ink dark:text-paper">
                                {formatMoney(item.revenue)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </SectionCard>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
