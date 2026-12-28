import { useCallback, useContext, useEffect, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import {
  Search,
  Eye,
  Ban,
  CheckCircle2,
  RefreshCw,
  X,
  ExternalLink,
  Package,
  ShoppingBag,
  Mail,
  Phone,
  MapPin,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminTable } from "@/components/admin/AdminTable";
import { StatusBadge } from "@/components/StatusBadge";
import { showConfirmToast } from "@/utils/confirmLogoutToast";
import { AuthContext } from "@/context/AuthContext";
import { Skeleton } from "@/components/ui/Skeleton";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { PaginationFooter } from "@/components/ui/PaginationFooter";

const inputClass =
  "w-full rounded-xl border border-ink/10 bg-transparent px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/35 transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-paper/15 dark:text-paper dark:placeholder:text-paper/30";

const selectClass =
  "w-full rounded-xl border border-ink/10 bg-paper px-3.5 py-2.5 text-sm text-ink transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-paper/15 dark:bg-night-card dark:text-paper sm:w-auto";

const STORE_STATUS_OPTIONS = ["Published", "Draft", "Suspended"];

const STATUS_SELECT_STYLES = {
  Published:
    "border-teal-500/30 bg-teal-500/10 text-teal-700 dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-200",
  Draft:
    "border-ink/15 bg-ink/5 text-ink dark:border-paper/20 dark:bg-paper/10 dark:text-paper",
  Suspended:
    "border-red-500/30 bg-red-500/10 text-red-600 dark:border-red-400/30 dark:bg-red-500/15 dark:text-red-300",
};

export function AdminStores() {
  const { token, backendUrl } = useContext(AuthContext);

  const [stores, setStores] = useState([]);
  const [filterOptions, setFilterOptions] = useState({
    statuses: STORE_STATUS_OPTIONS,
    categories: [],
  });

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [busyStoreId, setBusyStoreId] = useState(null);
  const [selectedStore, setSelectedStore] = useState(null);

  useEscapeKey(
    Boolean(selectedStore) && busyStoreId !== selectedStore?.store_id,
    () => setSelectedStore(null)
  );

  const handleSearchChange = (val) => {
    setSearch(val);
    if (val === "" && debouncedSearch !== "") {
      setDebouncedSearch("");
      setPage(1);
    }
  };

  const handleSearchSubmit = () => {
    setDebouncedSearch(search.trim());
    setPage(1);
  };

  useEffect(() => {
    setPage(1);
  }, [statusFilter, categoryFilter]);

  const fetchStores = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const { data } = await axios.get(`${backendUrl}/api/admin/stores`, {
        params: {
          page,
          limit: 10,
          search: debouncedSearch || undefined,
          status: statusFilter !== "all" ? statusFilter : undefined,
          category: categoryFilter !== "all" ? categoryFilter : undefined,
        },
        headers: { Authorization: `Bearer ${token}` },
      });

      if (data.success) {
        setStores(data.data || []);
        if (data.pagination) {
          setPagination(data.pagination);
        }
        if (data.filters) {
          const mergedStatuses = Array.from(
            new Set([...(data.filters.statuses || []), ...STORE_STATUS_OPTIONS])
          );
          setFilterOptions({
            statuses: mergedStatuses,
            categories: data.filters.categories || [],
          });
        }
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to load platform stores."
      );
    } finally {
      setLoading(false);
    }
  }, [backendUrl, categoryFilter, debouncedSearch, page, statusFilter, token]);

  useEffect(() => {
    fetchStores();
  }, [fetchStores]);

  const executeStatusChange = async (store, nextStatus) => {
    try {
      setBusyStoreId(store.store_id);
      const { data } = await axios.patch(
        `${backendUrl}/api/admin/stores/${store.store_id}/status`,
        { status: nextStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (data.success) {
        toast.success(data.message || `Store status updated to ${nextStatus}.`);
        setStores((prev) =>
          prev.map((s) =>
            s.store_id === store.store_id ? { ...s, status: nextStatus } : s
          )
        );
        if (selectedStore?.store_id === store.store_id) {
          setSelectedStore((prev) =>
            prev ? { ...prev, status: nextStatus } : null
          );
        }
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to update store status."
      );
    } finally {
      setBusyStoreId(null);
    }
  };

  const handleStatusChange = (store, nextStatus) => {
    if (nextStatus === store.status) return;

    const isSuspending = nextStatus === "Suspended";
    const isUnsuspending = store.status === "Suspended";

    if (!isSuspending && !isUnsuspending) {
      executeStatusChange(store, nextStatus);
      return;
    }

    const storeName = store.business_name || "this store";
    showConfirmToast({
      id: `confirm-store-status-${store.store_id}`,
      title: isSuspending ? `Suspend ${storeName}?` : `Unsuspend ${storeName}?`,
      warning: isSuspending
        ? "This storefront will go offline immediately and customers won't be able to view or order from it."
        : `This store's status will be updated to ${nextStatus}.`,
      confirmLabel: isSuspending
        ? "Suspend"
        : nextStatus === "Published"
          ? "Publish"
          : "Move to Draft",
      confirmVariant: isSuspending ? "danger" : "primary",
      onConfirm: () => executeStatusChange(store, nextStatus),
    });
  };

  const hasActiveFilters =
    search.trim() !== "" ||
    statusFilter !== "all" ||
    categoryFilter !== "all";

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setCategoryFilter("all");
  };

  return (
    <AdminLayout title="Stores" subtitle="Every store registered on CartGalaxy.">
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
              placeholder="Search by store, slug, owner, or city"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
            />
            <button
              type="submit"
              aria-label="Search stores"
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg bg-teal-500 text-white shadow-sm transition hover:bg-teal-600"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>

          <select
            className={selectClass}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            {filterOptions.statuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          {filterOptions.categories.length > 0 && (
            <select
              className={selectClass}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All Categories</option>
              {filterOptions.categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={fetchStores}
            disabled={loading}
            aria-label="Refresh stores"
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
            {loading ? "Loading..." : `${stores.length} store(s) found`}
          </span>
          <button
            type="button"
            onClick={clearFilters}
            disabled={!hasActiveFilters}
            className={`inline-flex items-center gap-1 font-semibold text-teal-600 transition hover:text-teal-700 dark:text-teal-300 dark:hover:text-teal-200 ${
              hasActiveFilters
                ? "opacity-100"
                : "pointer-events-none opacity-0"
            }`}
          >
            <X className="h-3.5 w-3.5" />
            Clear filters
          </button>
        </div>
      </div>

      <AdminTable
        columns={[
          "Store Name",
          "Owner",
          "Products",
          "Orders",
          "Status",
          "Created",
          "Actions",
        ]}
        isEmpty={!loading && stores.length === 0}
        emptyMessage={
          loading ? "Loading stores..." : "No stores match your filters."
        }
        footer={
          <PaginationFooter
            page={pagination.page || page}
            totalPages={pagination.totalPages || 1}
            total={pagination.total || 0}
            loading={loading}
            onPageChange={setPage}
          />
        }
      >
        {loading ? (
          Array.from({ length: 5 }).map((_, idx) => (
            <tr key={idx}>
              <td className="px-3 py-3"><Skeleton className="h-4 w-32" /></td>
              <td className="px-3 py-3"><Skeleton className="h-4 w-28" /></td>
              <td className="px-3 py-3"><Skeleton className="h-4 w-10" /></td>
              <td className="px-3 py-3"><Skeleton className="h-4 w-10" /></td>
              <td className="px-3 py-3"><Skeleton className="h-6 w-18 rounded-full" /></td>
              <td className="px-3 py-3"><Skeleton className="h-4 w-20" /></td>
              <td className="px-3 py-3"><Skeleton className="h-8 w-20 rounded-lg" /></td>
            </tr>
          ))
        ) : (
          stores.map((store) => {
            const isBusy = busyStoreId === store.store_id;
            const isSuspended = store.status === "Suspended";

            return (
              <tr
                key={store.store_id}
                className="transition-colors hover:bg-ink/[0.02] dark:hover:bg-paper/[0.03]"
              >
                <td className="px-3 py-3">
                  <div className="max-w-[155px]">
                    <p className="truncate font-medium text-ink dark:text-paper">
                      {store.business_name}
                    </p>
                    {store.store_slug && (
                      <p className="truncate text-xs text-ink-light dark:text-paper/50">
                        /{store.store_slug}
                      </p>
                    )}
                  </div>
                </td>
                <td className="px-3 py-3">
                  <div className="max-w-[165px]">
                    <p className="truncate text-ink dark:text-paper">
                      {store.owner_name || "—"}
                    </p>
                    {store.owner_email && (
                      <p className="truncate text-xs text-ink-light dark:text-paper/50">
                        {store.owner_email}
                      </p>
                    )}
                  </div>
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-ink-light dark:text-paper/60">
                  {store.product_count ?? 0}
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-ink-light dark:text-paper/60">
                  {store.order_count ?? 0}
                </td>
                <td className="whitespace-nowrap px-3 py-3">
                  <select
                    disabled={isBusy}
                    value={store.status}
                    onChange={(e) => handleStatusChange(store, e.target.value)}
                    aria-label={`Change status for ${store.business_name}`}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition focus:outline-none disabled:opacity-50 ${
                      STATUS_SELECT_STYLES[store.status] ||
                      "border-ink/10 bg-paper text-ink dark:border-paper/15 dark:bg-night-card dark:text-paper"
                    }`}
                  >
                    {STORE_STATUS_OPTIONS.map((opt) => (
                      <option
                        key={opt}
                        value={opt}
                        className="bg-paper text-ink dark:bg-night-card dark:text-paper"
                      >
                        {opt}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-ink-light dark:text-paper/60">
                  {store.created_at
                    ? new Date(store.created_at).toLocaleDateString()
                    : "—"}
                </td>
                <td className="whitespace-nowrap px-3 py-3">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setSelectedStore(store)}
                      aria-label={`View ${store.business_name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-ink/50 transition hover:bg-ink/5 hover:text-ink dark:text-paper/50 dark:hover:bg-paper/10 dark:hover:text-paper"
                    >
                      <Eye className="h-4 w-4" />
                    </button>

                    {store.store_slug && store.status === "Published" ? (
                      <a
                        href={`/store/${encodeURIComponent(store.store_slug)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${store.business_name} storefront`}
                        className="flex h-7 w-7 items-center justify-center rounded-full text-ink/50 transition hover:bg-ink/5 hover:text-ink dark:text-paper/50 dark:hover:bg-paper/10 dark:hover:text-paper"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    ) : (
                      <span className="h-7 w-7 shrink-0" aria-hidden="true" />
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        handleStatusChange(
                          store,
                          isSuspended ? "Published" : "Suspended"
                        )
                      }
                      aria-label={
                        isSuspended
                          ? `Publish ${store.business_name}`
                          : `Suspend ${store.business_name}`
                      }
                      className={`flex h-7 w-7 items-center justify-center rounded-full transition disabled:opacity-40 ${
                        isSuspended
                          ? "text-ink/50 hover:bg-teal-50 hover:text-teal-600 dark:text-paper/50 dark:hover:bg-teal-500/10"
                          : "text-ink/50 hover:bg-red-50 hover:text-red-600 dark:text-paper/50 dark:hover:bg-red-500/10"
                      }`}
                    >
                      {isSuspended ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <Ban className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </td>
              </tr>
            );
          })
        )}
      </AdminTable>

      {selectedStore && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-ink/10 bg-paper p-6 shadow-xl dark:border-paper/15 dark:bg-night-card">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <h2 className="break-words font-display text-xl font-semibold text-ink dark:text-paper">
                  {selectedStore.business_name}
                </h2>
                <p className="mt-0.5 break-words text-xs text-ink-light dark:text-paper/60">
                  {selectedStore.business_category || "Uncategorized"} ·{" "}
                  {selectedStore.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStore(null)}
                className="shrink-0 rounded-lg p-1.5 text-ink/50 hover:bg-ink/5 hover:text-ink dark:text-paper/50 dark:hover:bg-paper/10 dark:hover:text-paper"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3 text-sm text-ink-light dark:text-paper/75">
              <div className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" />
                <span className="min-w-0 flex-1 break-all">
                  {selectedStore.email || selectedStore.owner_email || "No email"}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" />
                <span className="min-w-0 flex-1 break-words">{selectedStore.phone || "No phone number"}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" />
                <span>
                  {[selectedStore.city, selectedStore.state, selectedStore.country]
                    .filter(Boolean)
                    .join(", ") || "Location not set"}
                </span>
              </div>
              <div className="flex items-center gap-4 pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <Package className="h-4 w-4 text-teal-600 dark:text-teal-300" />
                  {selectedStore.product_count ?? 0} product(s)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShoppingBag className="h-4 w-4 text-teal-600 dark:text-teal-300" />
                  {selectedStore.order_count ?? 0} order(s)
                </span>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-4 dark:border-paper/10">
              <select
                disabled={busyStoreId === selectedStore.store_id}
                value={selectedStore.status}
                onChange={(e) =>
                  handleStatusChange(selectedStore, e.target.value)
                }
                className={selectClass}
              >
                {STORE_STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    Status: {opt}
                  </option>
                ))}
              </select>

              {selectedStore.store_slug && selectedStore.status === "Published" && (
                <a
                  href={`/store/${encodeURIComponent(selectedStore.store_slug)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-600"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Storefront
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}

export default AdminStores;
