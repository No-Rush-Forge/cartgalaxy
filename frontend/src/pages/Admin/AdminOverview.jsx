import { useCallback, useContext, useEffect, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { Users, Store, ShoppingBag, UserCheck, ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminActivityList } from "@/components/admin/AdminActivityList";
import { SummaryCard } from "@/components/SummaryCard";
import { SectionCard } from "@/components/SectionCard";
import { StatusBadge } from "@/components/StatusBadge";
import { AuthContext } from "@/context/AuthContext";
import { Skeleton } from "@/components/ui/Skeleton";

export function AdminOverview() {
  const { token, backendUrl } = useContext(AuthContext);

  const [stats, setStats] = useState({
    total_users: 0,
    total_stores: 0,
    total_orders: 0,
    total_customers: 0,
    pending_moderation: 0,
  });
  const [storeBreakdown, setStoreBreakdown] = useState({
    published_stores: 0,
    draft_stores: 0,
    suspended_stores: 0,
  });
  const [recentUsers, setRecentUsers] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchOverview = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const { data } = await axios.get(`${backendUrl}/api/admin/overview`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (data.success && data.data) {
        if (data.data.stats) setStats(data.data.stats);
        if (data.data.storeBreakdown) {
          setStoreBreakdown(data.data.storeBreakdown);
        }
        setRecentUsers(data.data.recentUsers || []);
        setRecentActivity(
          (data.data.recentActivity || []).map((item) => ({
            ...item,
            time: item.created_at
              ? new Date(item.created_at).toLocaleString()
              : "",
          }))
        );
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to load admin overview."
      );
    } finally {
      setLoading(false);
    }
  }, [backendUrl, token]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  return (
    <AdminLayout
      title="Overview"
      subtitle="What's happening across CartGalaxy right now."
    >
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          icon={Users}
          title="Store Owners"
          value={loading ? "—" : stats.total_users}
        />
        <SummaryCard
          icon={Store}
          title="Total Stores"
          value={loading ? "—" : stats.total_stores}
        />
        <SummaryCard
          icon={ShoppingBag}
          title="Total Orders"
          value={loading ? "—" : stats.total_orders}
          tone="gold"
        />
        <SummaryCard
          icon={UserCheck}
          title="Customers"
          value={loading ? <Skeleton className="h-7 w-14" /> : stats.total_customers}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <AdminActivityList
            items={recentActivity}
            title="Recent Platform Activity"
            emptyMessage={
              loading
                ? "Loading recent platform activity..."
                : "No platform activity recorded yet."
            }
          />
        </div>

        <div className="min-w-0 space-y-6">
          <SectionCard
            title="Recent Users"
            description="Newest sign-ups across the platform."
          >
            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-3">
                    <div className="space-y-1.5">
                      <Skeleton className="h-4 w-28" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                    <Skeleton className="h-6 w-16 rounded-full" />
                  </div>
                ))}
              </div>
            ) : recentUsers.length === 0 ? (
              <p className="text-xs text-ink-light dark:text-paper/55">
                No users registered yet.
              </p>
            ) : (
              <div className="space-y-3">
                {recentUsers.map((user) => (
                  <div
                    key={user.user_id}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink dark:text-paper">
                        {user.full_name}
                      </p>
                      <p className="truncate text-xs text-ink-light dark:text-paper/55">
                        {user.created_at
                          ? new Date(user.created_at).toLocaleDateString()
                          : "—"}
                      </p>
                    </div>
                    <StatusBadge
                      status={user.is_active ? "Active" : "Suspended"}
                    />
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard
            title="Store Overview"
            description="Store status across the platform."
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-ink-light dark:text-paper/60">
                  Published Stores
                </span>
                <span className="font-mono font-semibold text-ink dark:text-paper">
                  {loading ? <Skeleton className="h-4 w-8" /> : storeBreakdown.published_stores}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-ink-light dark:text-paper/60">
                  Draft Stores
                </span>
                <span className="font-mono font-semibold text-ink dark:text-paper">
                  {loading ? <Skeleton className="h-4 w-8" /> : storeBreakdown.draft_stores}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-ink-light dark:text-paper/60">
                  Suspended Stores
                </span>
                <span className="font-mono font-semibold text-ink dark:text-paper">
                  {loading ? <Skeleton className="h-4 w-8" /> : storeBreakdown.suspended_stores}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-dashed border-ink/10 pt-2.5 text-sm dark:border-paper/10">
                <Link
                  to="/admin/moderation"
                  className="inline-flex items-center gap-1.5 text-ink-light hover:text-teal-600 dark:text-paper/60 dark:hover:text-teal-200"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Pending Image Reviews
                </Link>
                <span className="font-mono font-semibold text-ink dark:text-paper">
                  {loading ? <Skeleton className="h-4 w-8" /> : stats.pending_moderation}
                </span>
              </div>
            </div>
          </SectionCard>
        </div>
      </div>
    </AdminLayout>
  );
}

export default AdminOverview;
