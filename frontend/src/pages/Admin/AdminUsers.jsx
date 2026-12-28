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
  Store,
  Mail,
  Phone,
  MapPin,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminTable } from "@/components/admin/AdminTable";
import { StatusBadge } from "@/components/StatusBadge";
import { AuthContext } from "@/context/AuthContext";
import { showConfirmToast } from "@/utils/confirmLogoutToast";
import { Skeleton } from "@/components/ui/Skeleton";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { PaginationFooter } from "@/components/ui/PaginationFooter";

const inputClass =
  "w-full rounded-xl border border-ink/10 bg-transparent px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/35 transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-paper/15 dark:text-paper dark:placeholder:text-paper/30";

const selectClass =
  "w-full rounded-xl border border-ink/10 bg-paper px-3.5 py-2.5 text-sm text-ink transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-paper/15 dark:bg-night-card dark:text-paper sm:w-auto";

const ROLE_LABELS = {
  admin: "Admin",
  user: "Store Owner",
};

export function AdminUsers() {
  const { token, backendUrl, user: currentUser } = useContext(AuthContext);

  const [users, setUsers] = useState([]);
  const [filterOptions, setFilterOptions] = useState({
    roles: ["user", "admin"],
    categories: [],
  });

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [busyUserId, setBusyUserId] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);

  useEscapeKey(
    Boolean(selectedUser) && busyUserId !== selectedUser?.user_id,
    () => setSelectedUser(null)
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
  }, [roleFilter, statusFilter, categoryFilter]);

  const fetchUsers = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const { data } = await axios.get(`${backendUrl}/api/admin/users`, {
        params: {
          page,
          limit: 10,
          search: debouncedSearch || undefined,
          role: roleFilter !== "all" ? roleFilter : undefined,
          status: statusFilter !== "all" ? statusFilter : undefined,
          category: categoryFilter !== "all" ? categoryFilter : undefined,
        },
        headers: { Authorization: `Bearer ${token}` },
      });

      if (data.success) {
        setUsers(data.data || []);
        if (data.pagination) {
          setPagination(data.pagination);
        }
        if (data.filters) {
          setFilterOptions({
            roles:
              data.filters.roles?.length > 0
                ? data.filters.roles
                : ["user", "admin"],
            categories: data.filters.categories || [],
          });
        }
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to load platform users."
      );
    } finally {
      setLoading(false);
    }
  }, [
    backendUrl,
    categoryFilter,
    debouncedSearch,
    page,
    roleFilter,
    statusFilter,
    token,
  ]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const executeToggleStatus = async (targetUser, nextActive) => {
    try {
      setBusyUserId(targetUser.user_id);
      const { data } = await axios.patch(
        `${backendUrl}/api/admin/users/${targetUser.user_id}/status`,
        { is_active: nextActive },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (data.success) {
        toast.success(data.message);
        setUsers((prev) =>
          prev.map((u) =>
            u.user_id === targetUser.user_id
              ? { ...u, is_active: nextActive }
              : u
          )
        );
        if (selectedUser?.user_id === targetUser.user_id) {
          setSelectedUser((prev) =>
            prev ? { ...prev, is_active: nextActive } : null
          );
        }
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to update user status."
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const handleToggleStatus = (targetUser) => {
    const nextActive = !targetUser.is_active;
    const displayName = targetUser.full_name || targetUser.email || "this user";

    showConfirmToast({
      id: `confirm-user-status-${targetUser.user_id}`,
      title: nextActive ? `Activate ${displayName}?` : `Suspend ${displayName}?`,
      warning: nextActive
        ? "This user will regain access to sign in and manage their account."
        : "This user will be blocked from signing in until reactivated.",
      confirmLabel: nextActive ? "Activate" : "Suspend",
      confirmVariant: nextActive ? "primary" : "danger",
      onConfirm: () => executeToggleStatus(targetUser, nextActive),
    });
  };

  const handleRoleChange = async (targetUser, newRole) => {
    if (newRole === targetUser.role) return;
    try {
      setBusyUserId(targetUser.user_id);
      const { data } = await axios.patch(
        `${backendUrl}/api/admin/users/${targetUser.user_id}/role`,
        { role: newRole },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (data.success) {
        toast.success(data.message || "User role updated.");
        setUsers((prev) =>
          prev.map((u) =>
            u.user_id === targetUser.user_id ? { ...u, role: newRole } : u
          )
        );
        if (selectedUser?.user_id === targetUser.user_id) {
          setSelectedUser((prev) =>
            prev ? { ...prev, role: newRole } : null
          );
        }
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to update user role."
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const hasActiveFilters =
    search.trim() !== "" ||
    roleFilter !== "all" ||
    statusFilter !== "all" ||
    categoryFilter !== "all";

  const clearFilters = () => {
    setSearch("");
    setRoleFilter("all");
    setStatusFilter("all");
    setCategoryFilter("all");
  };

  return (
    <AdminLayout title="Users" subtitle="Manage and monitor CartGalaxy users.">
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
              placeholder="Search by name, email, phone, or city"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
            />
            <button
              type="submit"
              aria-label="Search users"
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg bg-teal-500 text-white shadow-sm transition hover:bg-teal-600"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>

          <select
            className={selectClass}
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="all">All Roles</option>
            {filterOptions.roles.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role] || role}
              </option>
            ))}
          </select>

          <select
            className={selectClass}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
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
            onClick={fetchUsers}
            disabled={loading}
            aria-label="Refresh users"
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
            {loading ? "Loading..." : `${users.length} user(s) found`}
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
        columns={["Name", "Email", "Role", "Stores", "Status", "Joined", "Actions"]}
        isEmpty={!loading && users.length === 0}
        emptyMessage={
          loading ? "Loading users..." : "No users match your filters."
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
              <td className="px-3 py-3"><Skeleton className="h-4 w-28" /></td>
              <td className="px-3 py-3"><Skeleton className="h-4 w-36" /></td>
              <td className="px-3 py-3"><Skeleton className="h-6 w-16 rounded-full" /></td>
              <td className="px-3 py-3"><Skeleton className="h-4 w-8" /></td>
              <td className="px-3 py-3"><Skeleton className="h-6 w-16 rounded-full" /></td>
              <td className="px-3 py-3"><Skeleton className="h-4 w-20" /></td>
              <td className="px-3 py-3"><Skeleton className="h-8 w-20 rounded-lg" /></td>
            </tr>
          ))
        ) : (
          users.map((user) => {
            const isSelf =
              String(currentUser?.user_id) === String(user.user_id);
            const statusLabel = user.is_active ? "Active" : "Suspended";
            const isBusy = busyUserId === user.user_id;

            return (
              <tr
                key={user.user_id}
                className="transition-colors hover:bg-ink/[0.02] dark:hover:bg-paper/[0.03]"
              >
                <td className="max-w-[155px] truncate px-3 py-3 font-medium text-ink dark:text-paper">
                  {user.full_name}
                  {isSelf && (
                    <span className="ml-2 rounded-md bg-teal-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700 dark:text-teal-200">
                      You
                    </span>
                  )}
                </td>
                <td className="max-w-[175px] truncate px-3 py-3 text-ink-light dark:text-paper/60">
                  {user.email}
                </td>
                <td className="whitespace-nowrap px-3 py-3">
                  <select
                    disabled={isSelf || isBusy}
                    value={user.role}
                    onChange={(e) => handleRoleChange(user, e.target.value)}
                    aria-label={`Change role for ${user.full_name}`}
                    className="rounded-lg border border-ink/10 bg-paper px-2 py-1 text-xs font-medium text-ink transition focus:border-teal-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 dark:border-paper/15 dark:bg-night-card dark:text-paper"
                  >
                    <option value="user">Store Owner</option>
                    <option value="admin">Admin</option>
                  </select>
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-ink-light dark:text-paper/60">
                  {user.store_count ?? 0}
                </td>
                <td className="whitespace-nowrap px-3 py-3">
                  <StatusBadge status={statusLabel} />
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-ink-light dark:text-paper/60">
                  {user.created_at
                    ? new Date(user.created_at).toLocaleDateString()
                    : "—"}
                </td>
                <td className="whitespace-nowrap px-3 py-3">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedUser(user)}
                      aria-label={`View ${user.full_name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-ink/50 transition hover:bg-ink/5 hover:text-ink dark:text-paper/50 dark:hover:bg-paper/10 dark:hover:text-paper"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={isSelf || isBusy}
                      onClick={() => handleToggleStatus(user)}
                      aria-label={
                        user.is_active
                          ? `Suspend ${user.full_name}`
                          : `Activate ${user.full_name}`
                      }
                      className={`flex h-8 w-8 items-center justify-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-40 ${
                        user.is_active
                          ? "text-ink/50 hover:bg-red-50 hover:text-red-600 dark:text-paper/50 dark:hover:bg-red-500/10"
                          : "text-ink/50 hover:bg-teal-50 hover:text-teal-600 dark:text-paper/50 dark:hover:bg-teal-500/10"
                      }`}
                    >
                      {user.is_active ? (
                        <Ban className="h-4 w-4" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </td>
              </tr>
            );
          })
        )}
      </AdminTable>

      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-ink/10 bg-paper p-6 shadow-xl dark:border-paper/15 dark:bg-night-card">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <h2 className="break-words font-display text-xl font-semibold text-ink dark:text-paper">
                  {selectedUser.full_name}
                </h2>
                <p className="mt-0.5 text-xs text-ink-light dark:text-paper/60">
                  {ROLE_LABELS[selectedUser.role] || selectedUser.role} ·{" "}
                  {selectedUser.is_active ? "Active" : "Suspended"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="shrink-0 rounded-lg p-1.5 text-ink/50 hover:bg-ink/5 hover:text-ink dark:text-paper/50 dark:hover:bg-paper/10 dark:hover:text-paper"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3 text-sm text-ink-light dark:text-paper/75">
              <div className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" />
                <span className="min-w-0 flex-1 break-all">{selectedUser.email}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" />
                <span className="min-w-0 flex-1 break-words">{selectedUser.phone || "No phone number"}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" />
                <span className="min-w-0 flex-1 break-words">
                  {[selectedUser.city, selectedUser.state, selectedUser.country]
                    .filter(Boolean)
                    .join(", ") || "Location not set"}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Store className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" />
                <span className="min-w-0 flex-1 break-words">
                  {selectedUser.store_count ?? 0} store(s) · Category:{" "}
                  {selectedUser.business_category || "Not specified"}
                </span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-ink/[0.03] p-3 text-xs dark:bg-paper/[0.04]">
              <div>
                <p className="text-ink-light dark:text-paper/55">Joined</p>
                <p className="mt-0.5 font-medium text-ink dark:text-paper">
                  {selectedUser.created_at
                    ? new Date(selectedUser.created_at).toLocaleString()
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-ink-light dark:text-paper/55">Last Login</p>
                <p className="mt-0.5 font-medium text-ink dark:text-paper">
                  {selectedUser.last_login
                    ? new Date(selectedUser.last_login).toLocaleString()
                    : "Never"}
                </p>
              </div>
            </div>

            {String(currentUser?.user_id) !== String(selectedUser.user_id) && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-4 dark:border-paper/10">
                <select
                  disabled={busyUserId === selectedUser.user_id}
                  value={selectedUser.role}
                  onChange={(e) =>
                    handleRoleChange(selectedUser, e.target.value)
                  }
                  className={selectClass}
                >
                  <option value="user">Role: Store Owner</option>
                  <option value="admin">Role: Admin</option>
                </select>

                <button
                  type="button"
                  disabled={busyUserId === selectedUser.user_id}
                  onClick={() => handleToggleStatus(selectedUser)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                    selectedUser.is_active
                      ? "bg-red-500/10 text-red-600 hover:bg-red-500/20 dark:text-red-400"
                      : "bg-teal-500 text-white hover:bg-teal-600"
                  }`}
                >
                  {selectedUser.is_active ? (
                    <>
                      <Ban className="h-3.5 w-3.5" /> Suspend User
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Activate User
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}

export default AdminUsers;
