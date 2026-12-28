import { useCallback, useContext, useEffect, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { Search, RefreshCw, X } from "lucide-react";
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

const PAGE_SIZE = 20;

export function AdminActivity() {
  const { token, backendUrl } = useContext(AuthContext);

  const [items, setItems] = useState([]);
  const [typeFilter, setTypeFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const handleSearchChange = (val) => {
    setSearch(val);
    if (val === "" && debouncedSearch !== "") {
      setDebouncedSearch("");
    }
  };

  const handleSearchSubmit = () => {
    setDebouncedSearch(search.trim());
  };

  const fetchActivity = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const { data } = await axios.get(`${backendUrl}/api/admin/activity`, {
        params: {
          type: typeFilter !== "all" ? typeFilter : undefined,
          search: debouncedSearch || undefined,
          limit: PAGE_SIZE,
          offset: 0,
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
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to load platform activity."
      );
    } finally {
      setLoading(false);
    }
  }, [backendUrl, debouncedSearch, token, typeFilter]);

  useEffect(() => {
    fetchActivity();
  }, [fetchActivity]);

  const hasFilters = typeFilter !== "all" || search.trim() !== "";

  return (
    <AdminLayout
      title="Activity"
      subtitle="A running log of platform-level events."
    >
      <div className="rounded-2xl border border-ink/8 bg-white/60 p-4 backdrop-blur-sm dark:border-paper/10 dark:bg-night-card/60">
        <div className="flex flex-wrap items-center gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSearchSubmit();
            }}
            className="relative min-w-[220px] flex-1"
          >
            <input
              type="search"
              maxLength={100}
              className={`${inputClass} pr-12`}
              placeholder="Search activity by title, user, store, or order"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
            />
            <button
              type="submit"
              aria-label="Search activity"
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg bg-teal-500 text-white shadow-sm transition hover:bg-teal-600"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>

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
              : items.length === 0
                ? "0 events"
                : `Showing latest ${items.length} event(s)`}
          </span>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setDebouncedSearch("");
              setTypeFilter("all");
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
      />
    </AdminLayout>
  );
}

export default AdminActivity;
