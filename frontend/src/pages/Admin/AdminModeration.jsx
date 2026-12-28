import { useCallback, useContext, useEffect, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import {
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  CheckCircle2,
  Trash2,
  Clock,
  Ban,
  Eye,
  EyeOff,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AuthContext } from "@/context/AuthContext";
import { Skeleton } from "@/components/ui/Skeleton";

const STATUS_TABS = [
  { key: "pending_review", label: "Pending Review", icon: Clock },
  { key: "blocked", label: "Blocked", icon: Ban },
  { key: "approved", label: "Approved", icon: ShieldCheck },
  { key: "removed", label: "Removed", icon: Trash2 },
  { key: "all", label: "All", icon: ShieldAlert },
];

const UPLOAD_TYPE_LABELS = {
  product_image: "Product Image",
  store_logo: "Store Logo",
  store_banner: "Store Banner",
  profile_picture: "Profile Picture",
};

export function AdminModeration() {
  const { token, backendUrl } = useContext(AuthContext);
  const [statusFilter, setStatusFilter] = useState("pending_review");
  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({
    pending_review: 0,
    blocked: 0,
    approved: 0,
    removed: 0,
  });
  const [loading, setLoading] = useState(true);
  const [rescanning, setRescanning] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [revealedIds, setRevealedIds] = useState({});

  const fetchLogs = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const { data } = await axios.get(
        `${backendUrl}/api/admin/moderation/images`,
        {
          params: { status: statusFilter },
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (data.success) {
        setItems(data.data || []);
        if (data.counts) setCounts(data.counts);
      }
    } catch (error) {
      const msg =
        error.response?.data?.message ||
        (error.response?.status
          ? `Failed to load image moderation queue (HTTP ${error.response.status}).`
          : error.message || "Failed to load image moderation queue.");
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [backendUrl, statusFilter, token]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleApprove = async (logId) => {
    try {
      setBusyId(logId);
      const { data } = await axios.post(
        `${backendUrl}/api/admin/moderation/images/${logId}/approve`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (data.success) {
        toast.success(data.message || "Image approved.");
        fetchLogs();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to approve image.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (logId) => {
    try {
      setBusyId(logId);
      const { data } = await axios.post(
        `${backendUrl}/api/admin/moderation/images/${logId}/remove`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (data.success) {
        toast.success(data.message || "Image removed from platform.");
        fetchLogs();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to remove image.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRescan = async () => {
    try {
      setRescanning(true);
      const { data } = await axios.post(
        `${backendUrl}/api/admin/moderation/rescan`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (data.success) {
        toast.success(data.message || "Rescan complete.");
        fetchLogs();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Rescan failed.");
    } finally {
      setRescanning(false);
    }
  };

  const toggleReveal = (logId) => {
    setRevealedIds((prev) => ({ ...prev, [logId]: !prev[logId] }));
  };

  return (
    <AdminLayout
      title="Image Safety Review"
      subtitle="Inspect queued uploads, blocked attempts, and re-run AI safety checks."
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink/8 bg-white/60 p-4 backdrop-blur-sm dark:border-paper/10 dark:bg-night-card/60">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = statusFilter === tab.key;
            const count =
              tab.key === "all"
                ? Object.values(counts).reduce((a, b) => a + b, 0)
                : counts[tab.key] ?? 0;

            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-teal-500 text-white shadow-sm shadow-teal-700/20"
                    : "bg-ink/5 text-ink/70 hover:bg-ink/10 dark:bg-paper/10 dark:text-paper/75 dark:hover:bg-paper/15"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-ink/10 text-ink/70 dark:bg-paper/15 dark:text-paper/80"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleRescan}
          disabled={rescanning || counts.pending_review === 0}
          className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-paper transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-paper dark:text-ink"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${rescanning ? "animate-spin" : ""}`}
          />
          {rescanning ? "Rescanning..." : "Re-scan Pending"}
        </button>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-ink/8 bg-white/70 p-4 dark:border-paper/10 dark:bg-night-card/70 space-y-3"
            >
              <Skeleton className="h-44 w-full rounded-xl" />
              <div className="flex items-center justify-between">
                <Skeleton className="h-5 w-24 rounded-lg" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <Skeleton className="h-4 w-3/4" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-ink/8 bg-white/60 p-10 text-center dark:border-paper/10 dark:bg-night-card/60">
          <ShieldCheck className="mx-auto h-10 w-10 text-teal-500" />
          <p className="mt-3 text-sm font-semibold text-ink dark:text-paper">
            No images in this category
          </p>
          <p className="mt-1 text-xs text-ink-light dark:text-paper/60">
            All reviewed or queued uploads matching this filter will appear here.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const isPending = item.status === "pending_review";
            const isRevealed = Boolean(revealedIds[item.log_id]) || !isPending;

            return (
              <div
                key={item.log_id}
                className="flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-ink/8 bg-white/70 p-4 dark:border-paper/10 dark:bg-night-card/70"
              >
                <div>
                  <div className="relative mb-3 flex h-44 items-center justify-center overflow-hidden rounded-xl bg-ink/5 dark:bg-paper/5">
                    {item.image_url ? (
                      <>
                        <img
                          src={item.image_url}
                          alt={item.upload_type}
                          className={`h-full w-full object-contain transition duration-200 ${
                            isRevealed ? "" : "scale-105 blur-xl"
                          }`}
                        />
                        {isPending && (
                          <button
                            type="button"
                            onClick={() => toggleReveal(item.log_id)}
                            className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm hover:bg-black/85"
                          >
                            {isRevealed ? (
                              <>
                                <EyeOff className="h-3 w-3" /> Hide
                              </>
                            ) : (
                              <>
                                <Eye className="h-3 w-3" /> Preview
                              </>
                            )}
                          </button>
                        )}
                      </>
                    ) : (
                      <div className="px-4 text-center text-xs text-ink-light dark:text-paper/55">
                        <Ban className="mx-auto mb-1.5 h-6 w-6 text-red-500" />
                        Blocked before storage
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-lg bg-teal-500/10 px-2 py-0.5 text-[11px] font-semibold text-teal-700 dark:text-teal-200">
                      {UPLOAD_TYPE_LABELS[item.upload_type] || item.upload_type}
                    </span>
                    <span className="rounded-lg bg-ink/5 px-2 py-0.5 text-[11px] font-medium uppercase text-ink/70 dark:bg-paper/10 dark:text-paper/70">
                      {item.status.replace("_", " ")}
                    </span>
                  </div>

                  <div className="mt-2.5 space-y-1 text-xs text-ink-light dark:text-paper/70">
                    {item.store_name && (
                      <p className="truncate">
                        <strong className="text-ink dark:text-paper">Store:</strong>{" "}
                        {item.store_name}
                      </p>
                    )}
                    {(item.uploader_name || item.uploader_email) && (
                      <p className="truncate">
                        <strong className="text-ink dark:text-paper">User:</strong>{" "}
                        {item.uploader_name || item.uploader_email}
                      </p>
                    )}
                    <p>
                      <strong className="text-ink dark:text-paper">Check:</strong>{" "}
                      {item.provider || "unknown"} ({item.category || "n/a"})
                    </p>
                    {item.reason && (
                      <p className="line-clamp-2 break-words text-[11px] opacity-85">
                        {item.reason}
                      </p>
                    )}
                    <p className="text-[11px] opacity-65">
                      {new Date(item.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>

                {(item.status === "pending_review" ||
                  item.status === "approved") &&
                  item.image_url && (
                    <div className="mt-4 flex gap-2 border-t border-ink/8 pt-3 dark:border-paper/10">
                      {item.status === "pending_review" && (
                        <button
                          type="button"
                          disabled={busyId === item.log_id}
                          onClick={() => handleApprove(item.log_id)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-teal-600 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === item.log_id}
                        onClick={() => handleRemove(item.log_id)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-500/20 disabled:opacity-50 dark:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                  )}
              </div>
            );
          })}
        </div>
      )}
    </AdminLayout>
  );
}

export default AdminModeration;
