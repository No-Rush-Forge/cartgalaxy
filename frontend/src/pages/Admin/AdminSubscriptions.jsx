import { useCallback, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import {
  CheckCircle2,
  Clock,
  XCircle,
  IndianRupee,
  RefreshCw,
  Settings2,
  MessageCircle,
  Check,
  BellRing,
  CreditCard,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminTable } from "@/components/admin/AdminTable";
import { SummaryCard } from "@/components/SummaryCard";
import { StatusBadge } from "@/components/StatusBadge";
import { AuthContext } from "@/context/AuthContext";
import { Skeleton } from "@/components/ui/Skeleton";
import { PaginationFooter } from "@/components/ui/PaginationFooter";

const STATUS_TABS = [
  { key: "pending_verification", label: "Pending Verification" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
  { key: "all", label: "All Requests" },
];

const REMINDER_MILESTONES = [15, 10, 7, 3, 1];

function sanitizeWhatsAppPhone(rawPhone) {
  const digits = String(rawPhone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function getTargetMilestone(daysRemaining) {
  // Smallest milestone >= daysRemaining (15d for 11-15d, 10d for 8-10d, 7d for 4-7d, 3d for 2-3d, 1d for <=1d).
  const matching = REMINDER_MILESTONES.filter((m) => daysRemaining <= m);
  if (matching.length > 0) {
    return matching[matching.length - 1];
  }
  return 15;
}

function buildExpiryWhatsAppUrl(item, milestoneDays) {
  const phone = sanitizeWhatsAppPhone(item.store_phone || item.owner_phone);
  if (!phone) return null;

  const ownerName = item.owner_name || "Store Owner";
  const storeName = item.store_name || "your CartGalaxy store";
  const expiryDate = item.expires_at
    ? new Date(item.expires_at).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "soon";
  const daysText =
    item.days_remaining <= 0
      ? "has expired"
      : `will expire in ${item.days_remaining} day${item.days_remaining === 1 ? "" : "s"}`;
  const reminderLine =
    item.days_remaining > 0
      ? `This is a ${item.days_remaining}-day renewal reminder from *CartGalaxy* for *${storeName}*.`
      : `This is a renewal reminder from *CartGalaxy* for *${storeName}*.`;

  const message = [
    `Hello ${ownerName},`,
    ``,
    reminderLine,
    ``,
    `• Current Plan: *${item.plan_name}* (${item.product_limit} products)`,
    `• Expiry Date: *${expiryDate}* (Your plan ${daysText})`,
    ``,
    `If not renewed before expiry:`,
    `1. Your store moves to the *Free Forever (10 products)* tier and extra published products will be set to Draft.`,
    `2. After 7 days of expiry, images for products beyond your first 10 created products will be removed from storage (product details stay safe).`,
    ``,
    `Please open your CartGalaxy *Subscription* page to renew and keep all your products live.`,
    ``,
    `Thank you,`,
    `CartGalaxy Team`,
  ].join("\n");

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function AdminSubscriptions() {
  const navigate = useNavigate();
  const { token, backendUrl } = useContext(AuthContext);

  const [activeTab, setActiveTab] = useState("verification");
  const [statusFilter, setStatusFilter] = useState("pending_verification");
  const [planTypeFilter, setPlanTypeFilter] = useState("all");
  const [reqPage, setReqPage] = useState(1);
  const [subPage, setSubPage] = useState(1);
  const [expPage, setExpPage] = useState(1);
  const [requestsPagination, setRequestsPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [subscriptionsPagination, setSubscriptionsPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [expiringPagination, setExpiringPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [requests, setRequests] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [stats, setStats] = useState({
    active_paid: 0,
    trial_users: 0,
    expired_users: 0,
    pending_verifications: 0,
    total_revenue: 0,
  });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const [expiringUsers, setExpiringUsers] = useState([]);
  const [expiringLoading, setExpiringLoading] = useState(false);
  const [openedWhatsApp, setOpenedWhatsApp] = useState({});
  const [markingSentId, setMarkingSentId] = useState(null);

  const fetchSubscriptions = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const { data } = await axios.get(
        `${backendUrl}/api/admin/subscriptions`,
        {
          params: {
            status: statusFilter,
            planType: planTypeFilter,
            reqPage,
            subPage,
            limit: 10,
          },
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (data.success && data.data) {
        setRequests(data.data.requests || []);
        setSubscriptions(data.data.subscriptions || []);
        if (data.data.requestsPagination) {
          setRequestsPagination(data.data.requestsPagination);
        }
        if (data.data.subscriptionsPagination) {
          setSubscriptionsPagination(data.data.subscriptionsPagination);
        }
        if (data.data.stats) setStats(data.data.stats);
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to load subscriptions."
      );
    } finally {
      setLoading(false);
    }
  }, [backendUrl, planTypeFilter, reqPage, statusFilter, subPage, token]);

  const fetchExpiringUsers = useCallback(async () => {
    if (!token) return;
    try {
      setExpiringLoading(true);
      const { data } = await axios.get(
        `${backendUrl}/api/admin/subscriptions/expiring`,
        {
          params: { page: expPage, limit: 10 },
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (data.success && Array.isArray(data.data)) {
        setExpiringUsers(data.data);
        if (data.pagination) {
          setExpiringPagination(data.pagination);
        }
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to load expiring plans."
      );
    } finally {
      setExpiringLoading(false);
    }
  }, [backendUrl, expPage, token]);

  useEffect(() => {
    fetchSubscriptions();
  }, [fetchSubscriptions]);

  useEffect(() => {
    fetchExpiringUsers();
  }, [fetchExpiringUsers]);

  const handleApprove = async (requestId) => {
    try {
      setBusyId(requestId);
      const { data } = await axios.post(
        `${backendUrl}/api/admin/subscriptions/${requestId}/approve`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (data.success) {
        toast.success(data.message || "Subscription activated.");
        fetchSubscriptions();
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to approve payment."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (requestId) => {
    try {
      setBusyId(requestId);
      const { data } = await axios.post(
        `${backendUrl}/api/admin/subscriptions/${requestId}/reject`,
        { adminNote: "UTR could not be matched in bank statement." },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (data.success) {
        toast.success(data.message || "Payment request rejected.");
        fetchSubscriptions();
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to reject payment."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleInformWhatsApp = (item, milestoneDays) => {
    const waUrl = buildExpiryWhatsAppUrl(item, milestoneDays);
    if (!waUrl) {
      toast.error("No valid WhatsApp phone number found for this owner.");
      return;
    }
    window.open(waUrl, "_blank", "noopener,noreferrer");
    setOpenedWhatsApp((prev) => ({
      ...prev,
      [item.user_id]: milestoneDays,
    }));
  };

  const handleConfirmSent = async (item) => {
    const milestoneDays =
      openedWhatsApp[item.user_id] ||
      getTargetMilestone(item.days_remaining);

    try {
      setMarkingSentId(item.user_id);
      const { data } = await axios.post(
        `${backendUrl}/api/admin/subscriptions/expiring/${item.user_id}/mark-sent`,
        {
          milestoneDays,
          expiresAt: item.expires_at,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (data.success) {
        toast.success(data.message || "WhatsApp reminder recorded.");
        setExpiringUsers((prev) =>
          prev.map((row) => {
            if (row.user_id !== item.user_id) return row;
            const existing = Array.isArray(row.sent_reminders)
              ? row.sent_reminders
              : [];
            const alreadyPresent = existing.some(
              (r) => Number(r.milestone_days) === Number(milestoneDays)
            );
            return alreadyPresent
              ? row
              : {
                  ...row,
                  sent_reminders: [
                    ...existing,
                    {
                      milestone_days: Number(milestoneDays),
                      sent_at: new Date().toISOString(),
                    },
                  ],
                };
          })
        );
        setOpenedWhatsApp((prev) => {
          const next = { ...prev };
          delete next[item.user_id];
          return next;
        });
        fetchExpiringUsers();
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to record reminder."
      );
    } finally {
      setMarkingSentId(null);
    }
  };

  const activeSubscriptions = subscriptions.filter((sub) => {
    const isFreeForever = sub.plan_id === "free-forever";
    const isExpired =
      !isFreeForever &&
      sub.expires_at &&
      new Date(sub.expires_at).getTime() <= Date.now();
    return !isExpired;
  });

  const filteredActiveSubscriptions = activeSubscriptions.filter((sub) => {
    if (planTypeFilter === "paid") return Number(sub.amount_inr) > 0;
    if (planTypeFilter === "trial") return sub.plan_id === "free-trial";
    if (planTypeFilter === "free_forever") return sub.plan_id === "free-forever";
    return true;
  });

  return (
    <AdminLayout
      title="Subscriptions"
      subtitle="Verify UPI payments, send expiry reminders, and manage store owner plans."
      actions={
        <button
          type="button"
          onClick={() => navigate("/admin/subscriptions/plans")}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-teal-700/20 transition hover:bg-teal-600"
        >
          <Settings2 className="h-3.5 w-3.5" />
          Manage Subscriptions
        </button>
      }
    >
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          icon={CheckCircle2}
          title="Paid Subscriptions"
          value={loading ? <Skeleton className="h-7 w-14" /> : stats.active_paid}
        />
        <SummaryCard
          icon={Clock}
          title="Free Trial Users"
          value={loading ? <Skeleton className="h-7 w-14" /> : stats.trial_users}
          tone="gold"
        />
        <SummaryCard
          icon={XCircle}
          title="Pending Verifications"
          value={loading ? <Skeleton className="h-7 w-14" /> : stats.pending_verifications}
          tone="gold"
        />
        <SummaryCard
          icon={IndianRupee}
          title="Verified Revenue"
          value={loading ? <Skeleton className="h-7 w-20" /> : `₹${stats.total_revenue}`}
        />
      </div>

      {/* Main 3-Tab Switcher */}
      <div
        role="tablist"
        aria-label="Admin Subscription Sections"
        className="grid w-full grid-cols-3 gap-2 rounded-2xl border border-ink/10 bg-ink/[0.03] p-1.5 backdrop-blur-sm dark:border-paper/10 dark:bg-paper/[0.04]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "verification"}
          onClick={() => setActiveTab("verification")}
          className={`flex min-w-0 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-xs font-semibold transition-all duration-200 sm:gap-2 sm:px-4 sm:text-sm ${
            activeTab === "verification"
              ? "bg-teal-500 text-white shadow-md shadow-teal-700/20"
              : "text-ink/65 hover:bg-white/70 hover:text-ink dark:text-paper/65 dark:hover:bg-paper/10 dark:hover:text-paper"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span className="truncate">Payment Verification</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "current_plans"}
          onClick={() => setActiveTab("current_plans")}
          className={`flex min-w-0 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-xs font-semibold transition-all duration-200 sm:gap-2 sm:px-4 sm:text-sm ${
            activeTab === "current_plans"
              ? "bg-teal-500 text-white shadow-md shadow-teal-700/20"
              : "text-ink/65 hover:bg-white/70 hover:text-ink dark:text-paper/65 dark:hover:bg-paper/10 dark:hover:text-paper"
          }`}
        >
          <CreditCard className="h-4 w-4 shrink-0" />
          <span className="truncate">Current Plan</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none ${
              activeTab === "current_plans"
                ? "bg-white/20 text-white"
                : "bg-ink/10 text-ink/70 dark:bg-paper/10 dark:text-paper/75"
            }`}
          >
            {activeSubscriptions.length}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "expiring"}
          onClick={() => setActiveTab("expiring")}
          className={`flex min-w-0 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-xs font-semibold transition-all duration-200 sm:gap-2 sm:px-4 sm:text-sm ${
            activeTab === "expiring"
              ? "bg-teal-500 text-white shadow-md shadow-teal-700/20"
              : "text-ink/65 hover:bg-white/70 hover:text-ink dark:text-paper/65 dark:hover:bg-paper/10 dark:hover:text-paper"
          }`}
        >
          <BellRing className="h-4 w-4 shrink-0" />
          <span className="truncate">Expiring Plans</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none ${
              activeTab === "expiring"
                ? "bg-white/20 text-white"
                : "bg-ink/10 text-ink/70 dark:bg-paper/10 dark:text-paper/75"
            }`}
          >
            {expiringUsers.length}
          </span>
        </button>
      </div>

      {activeTab === "verification" ? (
        <>
          {/* Payment Verification Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink/8 bg-white/60 p-4 backdrop-blur-sm dark:border-paper/10 dark:bg-night-card/60">
            <div className="flex flex-wrap gap-2">
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab.key);
                    setReqPage(1);
                  }}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    statusFilter === tab.key
                      ? "bg-teal-500 text-white shadow-sm shadow-teal-700/20"
                      : "bg-ink/5 text-ink/70 hover:bg-ink/10 dark:bg-paper/10 dark:text-paper/75 dark:hover:bg-paper/15"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={fetchSubscriptions}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-ink/10 px-3 py-2 text-xs font-semibold text-ink/70 transition hover:bg-ink/5 disabled:opacity-50 dark:border-paper/15 dark:text-paper/75 dark:hover:bg-paper/10"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>

          <AdminTable
            columns={[
              "Owner",
              "Plan",
              "Amount",
              "UTR / Ref",
              "Status",
              "Submitted",
              "Actions",
            ]}
            isEmpty={!loading && requests.length === 0}
            emptyMessage="No payment verification requests in this filter."
          >
            {requests.map((req) => (
              <tr
                key={req.request_id}
                className="transition-colors hover:bg-ink/[0.02] dark:hover:bg-paper/[0.03]"
              >
                <td className="max-w-[175px] px-3 py-3">
                  <p className="truncate font-medium text-ink dark:text-paper">
                    {req.owner_name || "Store Owner"}
                  </p>
                  <p className="truncate text-xs text-ink-light dark:text-paper/55">
                    {req.owner_email || req.user_id}
                  </p>
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-ink dark:text-paper">
                  {req.plan_name}
                </td>
                <td className="whitespace-nowrap px-3 py-3 font-semibold text-ink dark:text-paper">
                  ₹{req.amount_inr}
                </td>
                <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-ink-light dark:text-paper/70">
                  <p>{req.utr_number || "Awaiting UTR"}</p>
                  <p className="text-[11px] opacity-65">{req.reference_code}</p>
                </td>
                <td className="whitespace-nowrap px-3 py-3">
                  <span className="rounded-full bg-ink/5 px-2.5 py-0.5 text-xs font-semibold capitalize text-ink dark:bg-paper/10 dark:text-paper">
                    {req.status.replace("_", " ")}
                  </span>
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-xs text-ink-light dark:text-paper/60">
                  {new Date(req.created_at).toLocaleDateString()}
                </td>
                <td className="whitespace-nowrap px-3 py-3">
                  {req.status === "pending_verification" ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyId === req.request_id}
                        onClick={() => handleApprove(req.request_id)}
                        className="rounded-lg bg-teal-500 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-teal-600 disabled:opacity-50"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.request_id}
                        onClick={() => handleReject(req.request_id)}
                        className="rounded-lg bg-red-500/10 px-2.5 py-1 text-xs font-semibold text-red-600 transition hover:bg-red-500/20 disabled:opacity-50 dark:text-red-400"
                      >
                        Reject
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-ink-light dark:text-paper/50">
                      Reviewed
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </AdminTable>
          <PaginationFooter
            page={requestsPagination.page || reqPage}
            totalPages={requestsPagination.totalPages || 1}
            total={requestsPagination.total || 0}
            loading={loading}
            onPageChange={setReqPage}
          />
        </>
      ) : activeTab === "current_plans" ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink/8 bg-white/60 p-4 backdrop-blur-sm dark:border-paper/10 dark:bg-night-card/60">
            <div className="flex flex-wrap gap-2">
              {[
                { key: "all", label: "All Active" },
                { key: "paid", label: "Paid Plans" },
                { key: "trial", label: "Free Trial" },
                { key: "free_forever", label: "Free Forever" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setPlanTypeFilter(tab.key);
                    setSubPage(1);
                  }}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    planTypeFilter === tab.key
                      ? "bg-teal-500 text-white shadow-sm shadow-teal-700/20"
                      : "bg-ink/5 text-ink/70 hover:bg-ink/10 dark:bg-paper/10 dark:text-paper/75 dark:hover:bg-paper/15"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={fetchSubscriptions}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-ink/10 px-3 py-2 text-xs font-semibold text-ink/70 transition hover:bg-ink/5 disabled:opacity-50 dark:border-paper/15 dark:text-paper/75 dark:hover:bg-paper/10"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>

          <AdminTable
            columns={["Owner", "Current Plan", "Product Limit", "Status", "Valid Until"]}
            isEmpty={!loading && filteredActiveSubscriptions.length === 0}
            emptyMessage="No active plans in this filter."
          >
            {filteredActiveSubscriptions.map((sub) => {
              const isFreeForever = sub.plan_id === "free-forever";
              return (
                <tr
                  key={sub.subscription_id}
                  className="transition-colors hover:bg-ink/[0.02] dark:hover:bg-paper/[0.03]"
                >
                  <td className="max-w-[190px] px-3 py-3">
                    <p className="truncate font-medium text-ink dark:text-paper">
                      {sub.owner_name || "Store Owner"}
                    </p>
                    <p className="truncate text-xs text-ink-light dark:text-paper/55">
                      {sub.owner_email || sub.user_id}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-ink dark:text-paper">
                    {sub.plan_name} (₹{sub.amount_inr})
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-ink-light dark:text-paper/65">
                    {sub.product_limit} products
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <StatusBadge status="Active" />
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-ink-light dark:text-paper/60">
                    {isFreeForever
                      ? "Forever"
                      : sub.expires_at
                        ? new Date(sub.expires_at).toLocaleDateString()
                        : "—"}
                  </td>
                </tr>
              );
            })}
          </AdminTable>
          <PaginationFooter
            page={subscriptionsPagination.page || subPage}
            totalPages={subscriptionsPagination.totalPages || 1}
            total={subscriptionsPagination.total || 0}
            loading={loading}
            onPageChange={setSubPage}
          />
        </>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink/8 bg-white/60 p-4 backdrop-blur-sm dark:border-paper/10 dark:bg-night-card/60">
            <div>
              <h2 className="font-display text-base font-semibold text-ink dark:text-paper">
                Expiring Plans & WhatsApp Reminders (15, 10, 7, 3, 1 Days)
              </h2>
              <p className="text-xs text-ink-light dark:text-paper/60">
                Click <strong>Inform via WhatsApp</strong> to open the prefilled message, send it manually, then click <strong>Msg Sent Successfully</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={fetchExpiringUsers}
              disabled={expiringLoading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-ink/10 px-3 py-2 text-xs font-semibold text-ink/70 transition hover:bg-ink/5 disabled:opacity-50 dark:border-paper/15 dark:text-paper/75 dark:hover:bg-paper/10"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${expiringLoading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </div>

          <AdminTable
            columns={[
              "Owner / Store",
              "Plan & Expiry",
              "Days Left",
              "5-Step Reminders",
              "WhatsApp Action",
            ]}
            isEmpty={!expiringLoading && expiringUsers.length === 0}
            emptyMessage="No store owner plans expiring within the next 15 days."
          >
            {expiringUsers.map((item) => {
              const sentList = Array.isArray(item.sent_reminders)
                ? item.sent_reminders
                : [];
              const sentSet = new Set(sentList.map((r) => Number(r.milestone_days)));
              const targetMilestone = getTargetMilestone(item.days_remaining);
              const isCurrentSent = sentSet.has(targetMilestone);
              const awaitingConfirm =
                !isCurrentSent &&
                Number(openedWhatsApp[item.user_id]) === Number(targetMilestone);
              const hasPhone = Boolean(
                sanitizeWhatsAppPhone(item.store_phone || item.owner_phone)
              );

              return (
                <tr
                  key={item.user_id}
                  className="transition-colors hover:bg-ink/[0.02] dark:hover:bg-paper/[0.03]"
                >
                  <td className="max-w-[200px] px-3 py-3">
                    <p className="truncate font-medium text-ink dark:text-paper">
                      {item.owner_name || "Store Owner"}
                    </p>
                    <p className="truncate text-xs text-ink-light dark:text-paper/60">
                      {item.store_name || item.owner_email}
                    </p>
                    <p className="font-mono text-[11px] text-ink-light dark:text-paper/50">
                      {item.store_phone || item.owner_phone || "No phone"}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <p className="font-medium text-ink dark:text-paper">
                      {item.plan_name}
                    </p>
                    <p className="text-xs text-ink-light dark:text-paper/60">
                      {new Date(item.expires_at).toLocaleDateString()}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        item.days_remaining <= 0
                          ? "bg-red-500/15 text-red-600 dark:text-red-400"
                          : item.days_remaining <= 3
                            ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                            : "bg-teal-500/15 text-teal-700 dark:text-teal-300"
                      }`}
                    >
                      {item.days_remaining <= 0
                        ? "Expired"
                        : `${item.days_remaining}d left`}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {REMINDER_MILESTONES.map((m) => {
                        const isSent = sentSet.has(m);
                        const isFuture = item.days_remaining > m;
                        return (
                          <span
                            key={m}
                            title={
                              isSent
                                ? `${m}-day reminder sent`
                                : isFuture
                                  ? `Scheduled for ${m} days remaining`
                                  : `${m}-day reminder pending`
                            }
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                              isSent
                                ? "bg-teal-500/15 text-teal-700 dark:text-teal-300"
                                : targetMilestone === m
                                  ? "border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                                  : "bg-ink/5 text-ink/60 opacity-60 dark:bg-paper/10 dark:text-paper/60"
                            }`}
                          >
                            {isSent && <Check className="h-3 w-3" />}
                            {m}d
                          </span>
                        );
                      })}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {isCurrentSent ? (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500/15 px-3 py-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300">
                          <Check className="h-3.5 w-3.5" />
                          {targetMilestone}d Sent
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!hasPhone}
                          onClick={() =>
                            handleInformWhatsApp(item, targetMilestone)
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          Inform ({targetMilestone}d)
                        </button>
                      )}

                      {awaitingConfirm && (
                        <button
                          type="button"
                          disabled={markingSentId === item.user_id}
                          onClick={() => handleConfirmSent(item)}
                          className="inline-flex items-center gap-1 rounded-lg bg-teal-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-600 disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          {markingSentId === item.user_id
                            ? "Saving..."
                            : "Msg Sent Successfully"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </AdminTable>
          <PaginationFooter
            page={expiringPagination.page || expPage}
            totalPages={expiringPagination.totalPages || 1}
            total={expiringPagination.total || 0}
            loading={expiringLoading}
            onPageChange={setExpPage}
          />
        </div>
      )}
    </AdminLayout>
  );
}

export default AdminSubscriptions;
