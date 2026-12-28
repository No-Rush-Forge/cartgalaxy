import { useCallback, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Pencil,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminTable } from "@/components/admin/AdminTable";
import { StatusBadge } from "@/components/StatusBadge";
import { AuthContext } from "@/context/AuthContext";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { sanitizeDigits } from "@/utils/inputSanitizers";

const EMPTY_PLAN_FORM = {
  id: "",
  name: "",
  amountInr: "99",
  durationDays: "30",
  productLimit: "50",
  periodLabel: "/ month",
  description: "",
  featuresText: "",
  sortOrder: "0",
  isFree: false,
  highlighted: false,
  isActive: true,
};

export function AdminSubscriptionPlans() {
  const navigate = useNavigate();
  const { token, backendUrl } = useContext(AuthContext);

  const [plans, setPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [planForm, setPlanForm] = useState(EMPTY_PLAN_FORM);
  const [initialPlanForm, setInitialPlanForm] = useState(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [deletingPlan, setDeletingPlan] = useState(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  useEscapeKey(planModalOpen && !savingPlan, () => setPlanModalOpen(false));
  useEscapeKey(Boolean(deletingPlan) && !deletingBusy, () =>
    setDeletingPlan(null)
  );

  const fetchPlans = useCallback(async () => {
    if (!token) return;
    try {
      setPlansLoading(true);
      const { data } = await axios.get(
        `${backendUrl}/api/admin/subscription-plans`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (data.success && Array.isArray(data.data)) {
        setPlans(data.data);
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to load subscription plans."
      );
    } finally {
      setPlansLoading(false);
    }
  }, [backendUrl, token]);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  const openCreatePlanModal = () => {
    setEditingPlanId(null);
    setPlanForm({
      ...EMPTY_PLAN_FORM,
      sortOrder: String(plans.length + 1),
    });
    setPlanModalOpen(true);
  };

  const openEditPlanModal = (plan) => {
    const nextForm = {
      id: plan.id,
      name: plan.name || "",
      amountInr: String(plan.amountInr ?? 0),
      durationDays: String(plan.durationDays ?? 30),
      productLimit: String(plan.productLimit ?? 50),
      periodLabel: plan.periodLabel || "/ month",
      description: plan.description || "",
      featuresText: Array.isArray(plan.features) ? plan.features.join("\n") : "",
      sortOrder: String(plan.sortOrder ?? 0),
      isFree: Boolean(plan.isFree),
      highlighted: Boolean(plan.highlighted),
      isActive: Boolean(plan.isActive),
    };
    setEditingPlanId(plan.id);
    setPlanForm(nextForm);
    setInitialPlanForm(nextForm);
    setPlanModalOpen(true);
  };

  const handleSavePlan = async (e) => {
    e.preventDefault();
    if (!planForm.name.trim()) {
      toast.error("Plan name is required.");
      return;
    }

    const amountInr = Number(planForm.amountInr);
    if (
      planForm.amountInr === "" ||
      !Number.isFinite(amountInr) ||
      amountInr < 0 ||
      !Number.isInteger(amountInr)
    ) {
      toast.error("Price must be a whole number of 0 or more.");
      return;
    }

    const durationDays = Number(planForm.durationDays);
    if (
      planForm.durationDays === "" ||
      !Number.isFinite(durationDays) ||
      durationDays < 1 ||
      !Number.isInteger(durationDays)
    ) {
      toast.error("Duration must be at least 1 day.");
      return;
    }

    const productLimit = Number(planForm.productLimit);
    if (
      planForm.productLimit === "" ||
      !Number.isFinite(productLimit) ||
      productLimit < 1 ||
      !Number.isInteger(productLimit)
    ) {
      toast.error("Product limit must be at least 1.");
      return;
    }

    const payload = {
      id: planForm.id.trim() || undefined,
      name: planForm.name.trim(),
      amountInr,
      durationDays,
      productLimit,
      periodLabel: planForm.periodLabel.trim() || "/ month",
      description: planForm.description.trim(),
      features: planForm.featuresText
        .split(/\r?\n/)
        .map((f) => f.trim())
        .filter(Boolean),
      sortOrder: Number(planForm.sortOrder || 0),
      isFree: Boolean(planForm.isFree),
      highlighted: Boolean(planForm.highlighted),
      isActive: Boolean(planForm.isActive),
    };

    if (editingPlanId && initialPlanForm && JSON.stringify(planForm) === JSON.stringify(initialPlanForm)) {
      toast("No changes to save.");
      return;
    }

    try {
      setSavingPlan(true);
      if (editingPlanId) {
        const { data } = await axios.put(
          `${backendUrl}/api/admin/subscription-plans/${editingPlanId}`,
          payload,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (data.success) {
          toast.success(data.message || "Plan updated.");
          setPlanModalOpen(false);
          fetchPlans();
        }
      } else {
        const { data } = await axios.post(
          `${backendUrl}/api/admin/subscription-plans`,
          payload,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (data.success) {
          toast.success(data.message || "Plan created.");
          setPlanModalOpen(false);
          fetchPlans();
        }
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to save subscription plan."
      );
    } finally {
      setSavingPlan(false);
    }
  };

  const handleDeletePlan = async () => {
    if (!deletingPlan) return;
    try {
      setDeletingBusy(true);
      const { data } = await axios.delete(
        `${backendUrl}/api/admin/subscription-plans/${deletingPlan.id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (data.success) {
        toast.success(data.message || "Plan deleted.");
        setDeletingPlan(null);
        fetchPlans();
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to delete subscription plan."
      );
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <AdminLayout
      title="Manage Subscription Plans"
      subtitle="Create, edit, or deactivate plans synced to store owners and the public pricing page."
      actions={
        <button
          type="button"
          onClick={() => navigate("/admin/subscriptions")}
          className="inline-flex items-center gap-1.5 rounded-xl border border-ink/10 px-3.5 py-2 text-xs font-semibold text-ink/75 transition hover:bg-ink/5 dark:border-paper/15 dark:text-paper/80 dark:hover:bg-paper/10"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Subscriptions
        </button>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink/8 bg-white/60 p-4 backdrop-blur-sm dark:border-paper/10 dark:bg-night-card/60">
        <div>
          <h2 className="font-display text-base font-semibold text-ink dark:text-paper">
            Subscription Plans
          </h2>
          <p className="text-xs text-ink-light dark:text-paper/60">
            All changes appear immediately on Pricing and Store Owner Subscription pages.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchPlans}
            disabled={plansLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-ink/10 px-3 py-2 text-xs font-semibold text-ink/70 transition hover:bg-ink/5 disabled:opacity-50 dark:border-paper/15 dark:text-paper/75 dark:hover:bg-paper/10"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${plansLoading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreatePlanModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-teal-700/20 transition hover:bg-teal-600"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Plan
          </button>
        </div>
      </div>

      <AdminTable
        columns={[
          "Plan",
          "Price",
          "Duration",
          "Product Limit",
          "Visibility",
          "Actions",
        ]}
        isEmpty={!plansLoading && plans.length === 0}
        emptyMessage="No subscription plans found. Click Create Plan to add one."
      >
        {plans.map((plan) => (
          <tr
            key={plan.id}
            className="transition-colors hover:bg-ink/[0.02] dark:hover:bg-paper/[0.03]"
          >
            <td className="px-3 py-3">
              <div className="flex max-w-[240px] items-center gap-2">
                <span className="min-w-0 truncate font-medium text-ink dark:text-paper">
                  {plan.name}
                </span>
                {plan.highlighted && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-teal-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-teal-600 dark:text-teal-300">
                    <Star className="h-2.5 w-2.5" /> Popular
                  </span>
                )}
              </div>
              <p className="max-w-[240px] truncate font-mono text-[11px] text-ink-light dark:text-paper/50">
                {plan.id}
              </p>
            </td>
            <td className="whitespace-nowrap px-3 py-3 font-semibold text-ink dark:text-paper">
              ₹{plan.amountInr}{" "}
              <span className="text-xs font-normal text-ink-light dark:text-paper/55">
                {plan.periodLabel}
              </span>
            </td>
            <td className="whitespace-nowrap px-3 py-3 text-ink-light dark:text-paper/70">
              {plan.id === "free-forever" ? "Forever" : `${plan.durationDays} days`}
            </td>
            <td className="whitespace-nowrap px-3 py-3 text-ink-light dark:text-paper/70">
              {plan.productLimit} products
            </td>
            <td className="whitespace-nowrap px-3 py-3">
              <StatusBadge status={plan.isActive ? "Active" : "Suspended"} />
            </td>
            <td className="whitespace-nowrap px-3 py-3">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openEditPlanModal(plan)}
                  className="inline-flex items-center gap-1 rounded-lg border border-ink/10 px-2.5 py-1 text-xs font-semibold text-ink/75 transition hover:bg-ink/5 dark:border-paper/15 dark:text-paper/80 dark:hover:bg-paper/10"
                >
                  <Pencil className="h-3 w-3" />
                  Edit
                </button>
                {plan.id !== "free-trial" && plan.id !== "free-forever" && (
                  <button
                    type="button"
                    onClick={() => setDeletingPlan(plan)}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-500/10 px-2.5 py-1 text-xs font-semibold text-red-600 transition hover:bg-red-500/20 dark:text-red-400"
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete
                  </button>
                )}
              </div>
            </td>
          </tr>
        ))}
      </AdminTable>

      {/* Create / Edit Plan Modal */}
      {planModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-ink/10 bg-paper p-6 shadow-2xl dark:border-paper/15 dark:bg-night-card">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-semibold text-ink dark:text-paper">
                  {editingPlanId ? "Edit Subscription Plan" : "Create Subscription Plan"}
                </h3>
                <p className="text-xs text-ink-light dark:text-paper/60">
                  Changes sync directly to store owner and public pricing pages.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPlanModalOpen(false)}
                className="rounded-lg p-1.5 text-ink/50 hover:bg-ink/5 dark:text-paper/50 dark:hover:bg-paper/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSavePlan} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/60 dark:text-paper/60">
                    Plan Name <span className="text-teal-500">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={planForm.name}
                    onChange={(e) =>
                      setPlanForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="e.g. Pro Yearly"
                    className="w-full rounded-xl border border-ink/15 bg-white/80 px-3 py-2 text-sm text-ink outline-none focus:border-teal-500 dark:border-paper/15 dark:bg-night/60 dark:text-paper"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/60 dark:text-paper/60">
                    Plan ID / Slug
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    disabled={Boolean(editingPlanId)}
                    value={planForm.id}
                    onChange={(e) =>
                      setPlanForm((prev) => ({ ...prev, id: e.target.value }))
                    }
                    placeholder="Auto-generated if blank"
                    className="w-full rounded-xl border border-ink/15 bg-white/80 px-3 py-2 font-mono text-sm text-ink outline-none focus:border-teal-500 disabled:opacity-60 dark:border-paper/15 dark:bg-night/60 dark:text-paper"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/60 dark:text-paper/60">
                    Price (₹ INR) <span className="text-teal-500">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={planForm.amountInr}
                    onChange={(e) => {
                      const val = sanitizeDigits(e.target.value, 6);
                      setPlanForm((prev) => ({
                        ...prev,
                        amountInr: val,
                        isFree: val !== "" && Number(val) === 0,
                      }));
                    }}
                    className="w-full rounded-xl border border-ink/15 bg-white/80 px-3 py-2 text-sm text-ink outline-none focus:border-teal-500 dark:border-paper/15 dark:bg-night/60 dark:text-paper"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/60 dark:text-paper/60">
                    Duration (Days) <span className="text-teal-500">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={5}
                    value={planForm.durationDays}
                    onChange={(e) =>
                      setPlanForm((prev) => ({
                        ...prev,
                        durationDays: sanitizeDigits(e.target.value, 5),
                      }))
                    }
                    className="w-full rounded-xl border border-ink/15 bg-white/80 px-3 py-2 text-sm text-ink outline-none focus:border-teal-500 dark:border-paper/15 dark:bg-night/60 dark:text-paper"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/60 dark:text-paper/60">
                    Product Limit <span className="text-teal-500">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={planForm.productLimit}
                    onChange={(e) =>
                      setPlanForm((prev) => ({
                        ...prev,
                        productLimit: sanitizeDigits(e.target.value, 6),
                      }))
                    }
                    className="w-full rounded-xl border border-ink/15 bg-white/80 px-3 py-2 text-sm text-ink outline-none focus:border-teal-500 dark:border-paper/15 dark:bg-night/60 dark:text-paper"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/60 dark:text-paper/60">
                    Period Label
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={planForm.periodLabel}
                    onChange={(e) =>
                      setPlanForm((prev) => ({ ...prev, periodLabel: e.target.value }))
                    }
                    placeholder="/ month or / 3 months"
                    className="w-full rounded-xl border border-ink/15 bg-white/80 px-3 py-2 text-sm text-ink outline-none focus:border-teal-500 dark:border-paper/15 dark:bg-night/60 dark:text-paper"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/60 dark:text-paper/60">
                    Display Order
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={planForm.sortOrder}
                    onChange={(e) =>
                      setPlanForm((prev) => ({
                        ...prev,
                        sortOrder: sanitizeDigits(e.target.value, 4),
                      }))
                    }
                    className="w-full rounded-xl border border-ink/15 bg-white/80 px-3 py-2 text-sm text-ink outline-none focus:border-teal-500 dark:border-paper/15 dark:bg-night/60 dark:text-paper"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/60 dark:text-paper/60">
                  Description
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={planForm.description}
                  onChange={(e) =>
                    setPlanForm((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder="Short summary for this plan"
                  className="w-full rounded-xl border border-ink/15 bg-white/80 px-3 py-2 text-sm text-ink outline-none focus:border-teal-500 dark:border-paper/15 dark:bg-night/60 dark:text-paper"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/60 dark:text-paper/60">
                  Features (one per line)
                </label>
                <textarea
                  rows={4}
                  maxLength={2000}
                  value={planForm.featuresText}
                  onChange={(e) =>
                    setPlanForm((prev) => ({ ...prev, featuresText: e.target.value }))
                  }
                  placeholder={"Up to 100 Products\n90 Days Validity\nCustom Store Link & QR Code"}
                  className="w-full rounded-xl border border-ink/15 bg-white/80 px-3 py-2 text-sm text-ink outline-none focus:border-teal-500 dark:border-paper/15 dark:bg-night/60 dark:text-paper"
                />
              </div>

              <div className="flex flex-wrap gap-5 pt-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink dark:text-paper/85">
                  <input
                    type="checkbox"
                    checked={planForm.isActive}
                    onChange={(e) =>
                      setPlanForm((prev) => ({ ...prev, isActive: e.target.checked }))
                    }
                    className="h-4 w-4 rounded accent-teal-500"
                  />
                  Active (Visible to Users)
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink dark:text-paper/85">
                  <input
                    type="checkbox"
                    checked={planForm.highlighted}
                    onChange={(e) =>
                      setPlanForm((prev) => ({
                        ...prev,
                        highlighted: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded accent-teal-500"
                  />
                  Highlight as Popular
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink dark:text-paper/85">
                  <input
                    type="checkbox"
                    checked={planForm.isFree}
                    onChange={(e) =>
                      setPlanForm((prev) => ({ ...prev, isFree: e.target.checked }))
                    }
                    className="h-4 w-4 rounded accent-teal-500"
                  />
                  Free Plan
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPlanModalOpen(false)}
                  className="rounded-xl border border-ink/10 px-4 py-2 text-xs font-semibold text-ink/70 transition hover:bg-ink/5 dark:border-paper/15 dark:text-paper/75 dark:hover:bg-paper/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPlan}
                  className="rounded-xl bg-teal-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-600 disabled:opacity-50"
                >
                  {savingPlan
                    ? "Saving..."
                    : editingPlanId
                      ? "Save Changes"
                      : "Create Plan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Plan Confirmation Modal */}
      {deletingPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-ink/10 bg-paper p-6 shadow-2xl dark:border-paper/15 dark:bg-night-card">
            <h3 className="font-display text-base font-semibold text-ink dark:text-paper">
              Delete "{deletingPlan.name}"?
            </h3>
            <p className="mt-2 text-xs text-ink-light dark:text-paper/65">
              This will remove the plan from pricing and new purchases. Existing active subscriptions on this plan will not be affected.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingPlan(null)}
                disabled={deletingBusy}
                className="rounded-xl border border-ink/10 px-3.5 py-2 text-xs font-semibold text-ink/70 transition hover:bg-ink/5 dark:border-paper/15 dark:text-paper/75 dark:hover:bg-paper/10"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeletePlan}
                disabled={deletingBusy}
                className="rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {deletingBusy ? "Deleting..." : "Delete Plan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}

export default AdminSubscriptionPlans;
