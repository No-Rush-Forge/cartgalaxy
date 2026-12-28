import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import {
  Eye,
  Users,
  Globe,
  Store,
  Smartphone,
  Monitor,
  RefreshCw,
  Search,
  Radio,
  ExternalLink,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { SummaryCard } from "@/components/SummaryCard";
import { SectionCard } from "@/components/SectionCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { AuthContext } from "@/context/AuthContext";
import { Skeleton } from "@/components/ui/Skeleton";

const RANGE_OPTIONS = [
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 Days" },
  { value: "30d", label: "Last 30 Days" },
  { value: "all", label: "All Time" },
  { value: "custom", label: "Custom" },
];

export function AdminAnalytics() {
  const { token, backendUrl } = useContext(AuthContext);

  const [range, setRange] = useState("7d");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [pageType, setPageType] = useState("all");
  const [deviceType, setDeviceType] = useState("all");
  const [storeId, setStoreId] = useState("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const handleSearchChange = (val) => {
    setSearch(val);
    if (val === "" && debouncedSearch !== "") {
      setDebouncedSearch("");
    }
  };

  const handleSearchSubmit = () => {
    setDebouncedSearch(search.trim());
  };

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  const [realtime, setRealtime] = useState({
    active_visitors_5m: 0,
    active_landing_5m: 0,
    active_storefront_5m: 0,
  });
  const [summary, setSummary] = useState({
    total_views: 0,
    total_unique_visitors: 0,
    landing_views: 0,
    landing_unique: 0,
    marketing_views: 0,
    storefront_views: 0,
    storefront_unique: 0,
    mobile_views: 0,
    desktop_views: 0,
    tablet_views: 0,
  });
  const [dailyTrend, setDailyTrend] = useState([]);
  const [pageBreakdown, setPageBreakdown] = useState([]);
  const [storeBreakdown, setStoreBreakdown] = useState([]);
  const [storesList, setStoresList] = useState([]);

  const fetchAnalytics = useCallback(
    async ({ silent = false } = {}) => {
      if (!token) return;
      if (range === "custom" && (!startDate || !endDate)) return;

      try {
        if (silent) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        const { data } = await axios.get(`${backendUrl}/api/admin/analytics`, {
          params: {
            range,
            startDate: range === "custom" ? startDate : undefined,
            endDate: range === "custom" ? endDate : undefined,
            pageType,
            deviceType,
            storeId,
            search: debouncedSearch || undefined,
          },
          headers: { Authorization: `Bearer ${token}` },
        });

        if (data.success && data.data) {
          setRealtime(
            data.data.realtime || {
              active_visitors_5m: 0,
              active_landing_5m: 0,
              active_storefront_5m: 0,
            }
          );
          setSummary(data.data.summary || {});
          setDailyTrend(data.data.dailyTrend || []);
          setPageBreakdown(data.data.pageBreakdown || []);
          setStoreBreakdown(data.data.storeBreakdown || []);
          setStoresList(data.data.storesList || []);
          setLastUpdated(new Date());
        }
      } catch (error) {
        if (!silent) {
          toast.error(
            error.response?.data?.message || "Failed to load analytics."
          );
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [backendUrl, token, range, startDate, endDate, pageType, deviceType, storeId, debouncedSearch]
  );

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const maxTrendViews = useMemo(
    () => Math.max(1, ...dailyTrend.map((d) => Number(d.views || 0))),
    [dailyTrend]
  );

  const totalDeviceViews =
    Number(summary.mobile_views || 0) +
    Number(summary.desktop_views || 0) +
    Number(summary.tablet_views || 0);

  const mobilePct =
    totalDeviceViews > 0
      ? Math.round((Number(summary.mobile_views || 0) / totalDeviceViews) * 100)
      : 0;

  const desktopPct =
    totalDeviceViews > 0
      ? Math.round((Number(summary.desktop_views || 0) / totalDeviceViews) * 100)
      : 0;

  const tabletPct =
    totalDeviceViews > 0
      ? Math.round((Number(summary.tablet_views || 0) / totalDeviceViews) * 100)
      : 0;

  return (
    <AdminLayout
      title="Analytics"
      subtitle="Live visitor insights across CartGalaxy landing pages and store fronts."
      actions={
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
      }
    >
      {/* Live Realtime Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="relative flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" />
          </span>
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-ink dark:text-paper">
              <Radio className="h-4 w-4 text-emerald-500" />
              Live Visitors (Last 5 Minutes):{" "}
              <span className="font-mono text-base text-emerald-600 dark:text-emerald-400">
                {realtime.active_visitors_5m}
              </span>
            </p>
            <p className="text-xs text-ink-light dark:text-paper/60">
              Platform & Marketing: {realtime.active_landing_5m} · Storefronts:{" "}
              {realtime.active_storefront_5m}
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
        description="Slice traffic by date range, page category, device, or store."
      >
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

        {range === "custom" && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-xl border border-ink/10 bg-paper px-3 py-2 text-xs text-ink dark:border-paper/15 dark:bg-night dark:text-paper"
            />
            <span className="text-xs text-ink-light dark:text-paper/60">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-xl border border-ink/10 bg-paper px-3 py-2 text-xs text-ink dark:border-paper/15 dark:bg-night dark:text-paper"
            />
          </div>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-light dark:text-paper/55">
              Page Type
            </label>
            <select
              value={pageType}
              onChange={(e) => setPageType(e.target.value)}
              className="w-full rounded-xl border border-ink/10 bg-paper px-3 py-2 text-sm text-ink dark:border-paper/15 dark:bg-night dark:text-paper"
            >
              <option value="all">All Pages</option>
              <option value="landing">Landing Page (/)</option>
              <option value="marketing">Marketing Pages</option>
              <option value="storefront">Storefronts (/store/*)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-light dark:text-paper/55">
              Device
            </label>
            <select
              value={deviceType}
              onChange={(e) => setDeviceType(e.target.value)}
              className="w-full rounded-xl border border-ink/10 bg-paper px-3 py-2 text-sm text-ink dark:border-paper/15 dark:bg-night dark:text-paper"
            >
              <option value="all">All Devices</option>
              <option value="mobile">Mobile</option>
              <option value="desktop">Desktop</option>
              <option value="tablet">Tablet</option>
            </select>
          </div>

          <div className="min-w-0">
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-light dark:text-paper/55">
              Store
            </label>
            <select
              value={storeId}
              onChange={(e) => setStoreId(e.target.value)}
              className="w-full rounded-xl border border-ink/10 bg-paper px-3 py-2 text-sm text-ink dark:border-paper/15 dark:bg-night dark:text-paper"
            >
              <option value="all">All Stores</option>
              {storesList.map((st) => (
                <option key={st.store_id} value={st.store_id}>
                  {st.business_name} (/{st.store_slug})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-light dark:text-paper/55">
              Search Store / Path
            </label>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSearchSubmit();
              }}
              className="relative"
            >
              <input
                type="search"
                maxLength={100}
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Store name, slug, path..."
                className="w-full rounded-xl border border-ink/10 bg-paper py-2 pl-3 pr-11 text-sm text-ink placeholder:text-ink/40 dark:border-paper/15 dark:bg-night dark:text-paper dark:placeholder:text-paper/40"
              />
              <button
                type="submit"
                aria-label="Search analytics"
                className="absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg bg-teal-500 text-white shadow-sm transition hover:bg-teal-600"
              >
                <Search className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </SectionCard>

      {/* KPI Summary Cards */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          icon={Eye}
          title="Total Page Views"
          value={loading ? <Skeleton className="h-7 w-20" /> : Number(summary.total_views || 0).toLocaleString()}
        />
        <SummaryCard
          icon={Users}
          title="Unique Visitors"
          value={
            loading
              ? <Skeleton className="h-7 w-20" />
              : Number(summary.total_unique_visitors || 0).toLocaleString()
          }
        />
        <SummaryCard
          icon={Globe}
          title="Landing Page Views"
          value={
            loading ? "—" : Number(summary.landing_views || 0).toLocaleString()
          }
          subtitle={
            loading
              ? ""
              : `${Number(summary.landing_unique || 0).toLocaleString()} unique · ${Number(summary.marketing_views || 0).toLocaleString()} marketing`
          }
        />
        <SummaryCard
          icon={Store}
          title="Storefront Views"
          value={
            loading
              ? "—"
              : Number(summary.storefront_views || 0).toLocaleString()
          }
          subtitle={
            loading
              ? ""
              : `${Number(summary.storefront_unique || 0).toLocaleString()} unique visitors`
          }
        />
      </div>

      {/* Device Split & Daily Trend */}
      <div className="grid gap-6 lg:grid-cols-3">
        <SectionCard
          title="Device Breakdown"
          description="Mobile vs Desktop visitors"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-ink dark:text-paper">
                <Smartphone className="h-4 w-4 text-teal-500" />
                Mobile
              </span>
              <span className="font-mono font-semibold text-ink dark:text-paper">
                {Number(summary.mobile_views || 0).toLocaleString()} ({mobilePct}%)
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
                {Number(summary.desktop_views || 0).toLocaleString()} ({desktopPct}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-ink/10 dark:bg-paper/10">
              <div
                className="h-full rounded-full bg-indigo-500 transition-all"
                style={{ width: `${desktopPct}%` }}
              />
            </div>

            {Number(summary.tablet_views || 0) > 0 && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-ink-light dark:text-paper/70">Tablet</span>
                <span className="font-mono font-semibold text-ink dark:text-paper">
                  {Number(summary.tablet_views || 0).toLocaleString()} ({tabletPct}%)
                </span>
              </div>
            )}
          </div>
        </SectionCard>

        <SectionCard
          className="min-w-0 lg:col-span-2"
          title="Daily Traffic Trend"
          description="Views per day for the selected filters"
        >
          {dailyTrend.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-light dark:text-paper/60">
              No traffic recorded for this period yet.
            </p>
          ) : (
            <div className="flex h-44 items-end gap-2 overflow-x-auto pb-2 pt-4">
              {dailyTrend.map((day) => {
                const views = Number(day.views || 0);
                const heightPct = Math.max(8, Math.round((views / maxTrendViews) * 100));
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

      {/* Per-Store Visitor Breakdown */}
      <SectionCard
        title="Storefront Visitors"
        description="Visitor breakdown and orders for each store."
      >
        {storeBreakdown.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink-light dark:text-paper/60">
            No storefront visits recorded for the selected filters.
          </p>
        ) : (
          <div className="max-h-[480px] overflow-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="sticky top-0 z-10 bg-white dark:bg-night-card">
                <tr className="border-b border-ink/10 text-xs uppercase tracking-wider text-ink-light dark:border-paper/10 dark:text-paper/55">
                  <th className="pb-3 pr-4">Store</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 pr-4 text-right">Views</th>
                  <th className="pb-3 pr-4 text-right">Unique</th>
                  <th className="pb-3 pr-4 text-right">Mobile / Desktop</th>
                  <th className="pb-3 pr-4 text-right">Orders</th>
                  <th className="pb-3 text-right">Last Visited</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/8 dark:divide-paper/8">
                {storeBreakdown.map((row) => (
                  <tr key={row.store_id} className="hover:bg-ink/[0.02] dark:hover:bg-paper/[0.02]">
                    <td className="py-3 pr-4">
                      <div className="flex max-w-[240px] items-center gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-ink dark:text-paper">
                            {row.business_name}
                          </p>
                          <p className="truncate text-xs text-ink-light dark:text-paper/55">
                            /store/{row.store_slug}
                            {row.owner_name ? ` · ${row.owner_name}` : ""}
                          </p>
                        </div>
                        <a
                          href={`/store/${encodeURIComponent(row.store_slug)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 text-ink/40 hover:text-teal-500 dark:text-paper/40"
                          title="Open storefront"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="py-3 pr-4 text-right font-mono font-semibold text-ink dark:text-paper">
                      {Number(row.views || 0).toLocaleString()}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-ink dark:text-paper">
                      {Number(row.unique_visitors || 0).toLocaleString()}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs text-ink-light dark:text-paper/65">
                      {row.mobile_views} / {row.desktop_views}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-ink dark:text-paper">
                      {row.orders_count}
                    </td>
                    <td className="py-3 text-right text-xs text-ink-light dark:text-paper/60">
                      {row.last_visited_date || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {/* Top Pages Breakdown */}
      <SectionCard
        title="Top Pages"
        description="Most visited routes across CartGalaxy."
      >
        {pageBreakdown.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink-light dark:text-paper/60">
            No page views recorded for the selected filters.
          </p>
        ) : (
          <div className="max-h-[480px] overflow-auto">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead className="sticky top-0 z-10 bg-white dark:bg-night-card">
                <tr className="border-b border-ink/10 text-xs uppercase tracking-wider text-ink-light dark:border-paper/10 dark:text-paper/55">
                  <th className="pb-3 pr-4">Path</th>
                  <th className="pb-3 pr-4">Type</th>
                  <th className="pb-3 pr-4 text-right">Views</th>
                  <th className="pb-3 text-right">Unique Visitors</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/8 dark:divide-paper/8">
                {pageBreakdown.map((page) => (
                  <tr key={`${page.page_path}-${page.page_type}`}>
                    <td className="py-2.5 pr-4 font-mono text-xs text-ink dark:text-paper">
                      {page.page_path}
                    </td>
                    <td className="py-2.5 pr-4 capitalize text-xs text-ink-light dark:text-paper/65">
                      {page.page_type}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono font-semibold text-ink dark:text-paper">
                      {Number(page.views || 0).toLocaleString()}
                    </td>
                    <td className="py-2.5 text-right font-mono text-ink dark:text-paper">
                      {Number(page.unique_visitors || 0).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </AdminLayout>
  );
}
