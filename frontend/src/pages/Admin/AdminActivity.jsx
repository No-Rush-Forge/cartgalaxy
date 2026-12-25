import { useCallback, useContext, useEffect, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { Search, RefreshCw, X, ChevronLeft, ChevronRight } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminActivityList } from "@/components/admin/AdminActivityList";
import { AuthContext } from "@/context/AuthContext";

const inputClass =
  "w-full rounded-xl border border-ink/10 bg-transparent px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/35 transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-paper/15 dark:text-paper dark:placeholder:text-paper/30";

const selectClass =
  "w-full rounded-xl border border-ink/10 bg-paper px-3.5 py-2.5 text-sm text-ink transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-paper/15 dark:bg-night-card dark:text-paper sm:w-auto";

const TYPE_OPTIONS = [
  { value: "all", label: "All Events" },
  { value: "user", label: "Store Owners" },
  { value: "store", label: "Stores" },
  { value: "order", label: "Orders" },
  { value: "account", label: "Customers" },
  { value: "moderation", label: "Image Safety" },
];

const PAGE_SIZE = 15;

export function AdminActivity() {
  const { token, backendUrl } = useContext(AuthContext);

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchActivity = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const offset = (page - 1) * PAGE_SIZE;
      const { data } = await axios.get(`${backendUrl}/api/admin/activity`, {
        params: {
          type: typeFilter !== "all" ? typeFilter : undefined,
          search: debouncedSearch || undefined,
          limit: PAGE_SIZE,
          offset,
        },
        headers: { Authorization: `Bearer ${token}` },
      });

      if (data.success) {
        const formatted = (data.data || []).map((row) => ({
          ...row,
          time: row.created_at
            ? new Date(row.created_at).toLocaleString()
            : "",
        }));
        setItems(formatted);
        setTotal(Number(data.pagination?.total ?? formatted.length));
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to load platform activity."
      );
    } finally {
      setLoading(false);
    }
  }, [backendUrl, debouncedSearch, page, token, typeFilter]);

  useEffect(() => {
    fetchActivity();
  }, [fetchActivity]);

  const hasFilters = typeFilter !== "all" || search.trim() !== "";
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const startItem = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endItem = Math.min(total, (page - 1) * PAGE_SIZE + items.length);

  return (
    <AdminLayout
      title="Activity"
      subtitle="A running log of platform-level events."
    >
      <div className="rounded-2xl border border-ink/8 bg-white/60 p-4 backdrop-blur-sm dark:border-paper/10 dark:bg-night-card/60">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/35 dark:text-paper/35" />
            <input
              className={`${inputClass} pl-10`}
              placeholder="Search activity by title, user, store, or order"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className={selectClass}
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
          >
            {TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={fetchActivity}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-ink/10 px-3 py-2.5 text-xs font-semibold text-ink/70 transition hover:bg-ink/5 disabled:opacity-50 dark:border-paper/15 dark:text-paper/75 dark:hover:bg-paper/10"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>

        <div className="mt-3 flex min-h-[24px] items-center justify-between border-t border-dashed border-ink/8 pt-2.5 text-xs dark:border-paper/10">
          <span className="text-ink-light dark:text-paper/55">
            {loading
              ? "Loading..."
              : total === 0
                ? "0 events"
                : `Showing ${startItem}–${endItem} of ${total} event(s)`}
          </span>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setTypeFilter("all");
              setPage(1);
            }}
            disabled={!hasFilters}
            className={`inline-flex items-center gap-1 font-semibold text-teal-600 transition hover:text-teal-700 dark:text-teal-300 dark:hover:text-teal-200 ${
              hasFilters ? "opacity-100" : "pointer-events-none opacity-0"
            }`}
          >
            <X className="h-3.5 w-3.5" />
            Clear filters
          </button>
        </div>
      </div>

      <AdminActivityList
        items={items}
        title="Platform Activity"
        scrollable
        emptyMessage={
          loading
            ? "Loading platform activity..."
            : "No activity matches your filters."
        }
        footer={
          totalPages > 1 ? (
            <div className="mt-5 flex items-center justify-between border-t border-dashed border-ink/10 pt-4 text-xs dark:border-paper/10">
              <span className="text-ink-light dark:text-paper/60">
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-xl border border-ink/10 px-3 py-1.5 font-semibold text-ink/75 transition hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-45 dark:border-paper/15 dark:text-paper/75 dark:hover:bg-paper/10"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-xl border border-ink/10 px-3 py-1.5 font-semibold text-ink/75 transition hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-45 dark:border-paper/15 dark:text-paper/75 dark:hover:bg-paper/10"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : null
        }
      />
    </AdminLayout>
  );
}

export default AdminActivity;
