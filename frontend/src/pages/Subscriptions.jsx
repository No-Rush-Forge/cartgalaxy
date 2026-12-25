import { useCallback, useContext, useEffect, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import QRCode from "qrcode";
import {
  Package,
  ShoppingBag,
  Store,
  Calendar,
  Sparkles,
  ShieldCheck,
  Copy,
  X,
  CheckCircle2,
  Clock,
  Info,
  Smartphone,
  QrCode,
  Download,
  ExternalLink,
  AlertTriangle,
} from "lucide-react";
import { Sheet, SheetContent } from "../components/ui/sheet";
import Sidebar from "../components/SideBar";
import { MobileNavbar } from "../components/MobileNavbar";
import { SummaryCard } from "../components/SummaryCard";
import { PricingCard } from "../components/subscription/PricingCard";
import { StatusBadge } from "../components/StatusBadge";
import { PlanStatusPill } from "../components/userDashboard/DashboardHeader";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { AuthContext } from "../context/AuthContext";
import { plansData as fallbackPlans } from "../data/plansData";

export function Subscriptions() {
  const {
    token,
    backendUrl,
    subscriptionData: sharedSubscriptionData,
    fetchSubscriptionData: fetchSharedSubscriptionData,
  } = useContext(AuthContext);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [subscription, setSubscription] = useState(null);
  const [usage, setUsage] = useState({
    total_products: 0,
    total_stores: 0,
    monthly_orders: 0,
  });
  const [plans, setPlans] = useState(fallbackPlans);
  const [requests, setRequests] = useState([]);

  const [initiatingPlanId, setInitiatingPlanId] = useState(null);
  const [claimModalPlan, setClaimModalPlan] = useState(null);
  const [claimingTrial, setClaimingTrial] = useState(false);
  const [stackConfirmPlan, setStackConfirmPlan] = useState(null);
  const [paymentSession, setPaymentSession] = useState(null);
  const [paymentMode, setPaymentMode] = useState("qr");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [utrNumber, setUtrNumber] = useState("");
  const [showUtrHelp, setShowUtrHelp] = useState(false);
  const [submittingUtr, setSubmittingUtr] = useState(false);

  const fetchSubscriptionData = useCallback(
    async ({ force = true } = {}) => {
      if (!token) return;
      try {
        setLoading(true);
        const payload = await fetchSharedSubscriptionData({ force });
        if (payload) {
          setSubscription(payload.subscription || null);
          if (payload.usage) setUsage(payload.usage);
          if (Array.isArray(payload.plans) && payload.plans.length > 0) {
            setPlans(
              payload.plans.map((p) => ({
                id: p.id,
                name: p.name,
                price: `₹${p.amountInr}`,
                period: p.periodLabel,
                amountInr: p.amountInr,
                isFree: p.isFree,
                highlighted: p.highlighted,
                features:
                  Array.isArray(p.features) && p.features.length > 0
                    ? p.features
                    : [
                        `Up to ${p.productLimit} Products`,
                        `${p.durationDays} Days Validity`,
                        "Custom Store Link & QR Code",
                        "WhatsApp & CartGalaxy Orders",
                        "Zero Payment Gateway Fees",
                      ],
              }))
            );
          }
          setRequests(payload.requests || []);
        }
      } catch (error) {
        toast.error(
          error.response?.data?.message || "Failed to load subscription details."
        );
      } finally {
        setLoading(false);
      }
    },
    [token, fetchSharedSubscriptionData]
  );

  useEffect(() => {
    fetchSubscriptionData({ force: !sharedSubscriptionData });
  }, [fetchSubscriptionData]);

  const hasActivePaidPlan = Boolean(
    subscription &&
      !subscription.isFreeForever &&
      !subscription.isExpired &&
      Number(subscription.amount_inr) > 0
  );

  const startPaymentSession = async (plan) => {
    try {
      setInitiatingPlanId(plan.id);
      const { data } = await axios.post(
        `${backendUrl}/api/subscriptions/initiate`,
        { planId: plan.id },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (data.success && data.data) {
        const qr = await QRCode.toDataURL(data.data.upi_uri, {
          width: 240,
          margin: 2,
        });
        const isMobileDevice =
          typeof window !== "undefined" &&
          (window.innerWidth < 640 ||
            /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || ""));
        setQrDataUrl(qr);
        setPaymentMode(isMobileDevice ? "upi_app" : "qr");
        setPaymentSession(data.data);
        setUtrNumber("");
        setShowUtrHelp(false);
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Unable to start UPI payment session."
      );
    } finally {
      setInitiatingPlanId(null);
    }
  };

  const handlePlanAction = async (plan) => {
    if (plan.id === "free-forever") {
      toast("Free Forever (10 products) is always included with your account.");
      return;
    }

    if (plan.isFree || plan.amountInr === 0) {
      if (subscription?.hasClaimedFreeTrial || subscription?.plan_id === "free-trial") {
        toast("You have already claimed your one-time 30-day Free Plan.");
        return;
      }
      if (hasActivePaidPlan) {
        toast(
          "You currently have an active paid plan. You can still claim your one-time 30-day Free Plan after your paid plan expires."
        );
        return;
      }
      setClaimModalPlan(plan);
      return;
    }

    if (hasActivePaidPlan) {
      setStackConfirmPlan(plan);
      return;
    }

    await startPaymentSession(plan);
  };

  const handleConfirmClaimFreePlan = async () => {
    try {
      setClaimingTrial(true);
      const { data } = await axios.post(
        `${backendUrl}/api/subscriptions/claim-free-trial`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (data.success) {
        toast.success(
          data.message || "Your 30-day Free Plan (50 products) is now active!"
        );
        setClaimModalPlan(null);
        fetchSubscriptionData();
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Unable to claim free plan."
      );
    } finally {
      setClaimingTrial(false);
    }
  };

  const handleSubmitUtr = async (e) => {
    e.preventDefault();
    if (!paymentSession) return;
    const cleanUtr = utrNumber.trim().toUpperCase();
    if (!/^[A-Z0-9]{10,22}$/.test(cleanUtr)) {
      toast.error(
        "Please enter a valid 10–22 character UPI UTR / Reference Number."
      );
      return;
    }
    try {
      setSubmittingUtr(true);
      const { data } = await axios.post(
        `${backendUrl}/api/subscriptions/submit-utr`,
        {
          requestId: paymentSession.request_id,
          utrNumber: utrNumber.trim(),
          integrityHash: paymentSession.integrity_hash,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (data.success) {
        toast.success(data.message);
        setPaymentSession(null);
        setQrDataUrl("");
        setUtrNumber("");
        fetchSubscriptionData();
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to submit UTR reference."
      );
    } finally {
      setSubmittingUtr(false);
    }
  };

  const copyText = (value, label) => {
    navigator.clipboard.writeText(value);
    toast.success(`${label} copied`);
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl || !paymentSession) return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `cartgalaxy-upi-${paymentSession.reference_code}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("QR downloaded! Open your UPI app and choose 'Scan from Gallery'.");
  };

  const productLimit = subscription?.effectiveProductLimit ?? subscription?.product_limit ?? 10;
  const expiryText = subscription?.isFreeForever
    ? "No Expiry (Forever)"
    : subscription?.expires_at
      ? new Date(subscription.expires_at).toLocaleDateString()
      : "—";

  return (
    <div className="min-h-screen bg-paper text-ink dark:bg-night dark:text-paper">
      <MobileNavbar onMenuClick={() => setMobileNavOpen(true)} />
      <div className="mx-auto flex max-w-[1400px]">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-ink/8 bg-paper/60 px-5 py-6 dark:border-paper/10 dark:bg-night/60 lg:flex">
          <Sidebar activeHref="/subscription" />
        </aside>

        <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
          <SheetContent>
            <Sidebar
              activeHref="/subscription"
              onNavigate={() => setMobileNavOpen(false)}
            />
          </SheetContent>
        </Sheet>

        <main className="min-w-0 flex-1 px-4 pb-8 pt-0 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="sticky top-[63px] z-20 -mx-4 border-b border-ink/8 bg-paper px-4 pb-4 pt-4 dark:border-paper/10 dark:bg-night sm:-mx-8 sm:px-8 sm:pt-6 lg:top-0 lg:-mx-10 lg:px-10">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h1 className="font-display text-xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
                    Subscriptions
                  </h1>
                  <p className="mt-1 text-xs text-ink-light dark:text-paper/65 sm:text-sm">
                    Manage your plan, product limits, and UPI payment verification.
                  </p>
                </div>

                {!loading && (
                  <div className="shrink-0">
                    <PlanStatusPill
                      plan={subscription?.plan_name || "Free Forever"}
                      expiresAt={subscription?.expires_at || null}
                      isFreeForever={
                        subscription ? Boolean(subscription.isFreeForever) : true
                      }
                      isExpired={Boolean(subscription?.isExpired)}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Current Plan */}
            <Card className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-5 bg-teal-500 px-6 py-6 text-white">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider">
                    <Sparkles className="h-3.5 w-3.5" /> Current Plan
                  </span>
                  <p className="mt-3 font-display text-2xl font-semibold">
                    {loading
                      ? "Loading..."
                      : subscription?.isExpired
                        ? "Free Forever (Expired Plan Fallback)"
                        : subscription?.plan_name || "Free Forever"}
                  </p>
                  <p className="text-sm text-white/80">
                    {subscription?.isFreeForever
                      ? `₹0 · Up to ${productLimit} Products Forever`
                      : subscription?.isExpired
                        ? `Expired · Capped at ${productLimit} Published Products`
                        : subscription
                          ? `₹${subscription.amount_inr} · Up to ${productLimit} Products`
                          : "₹0 · Up to 10 Products Forever"}
                  </p>
                </div>
                <Button
                  variant="gold"
                  onClick={() =>
                    document
                      .getElementById("available-plans")
                      ?.scrollIntoView({ behavior: "smooth" })
                  }
                >
                  View Plans
                </Button>
              </div>
              <div className="flex flex-wrap gap-8 px-6 py-5">
                <div>
                  <p className="text-xs uppercase tracking-wide text-ink-light dark:text-paper/55">
                    Status
                  </p>
                  <div className="mt-1.5">
                    <StatusBadge
                      status={subscription?.effectiveStatus || "Active"}
                    />
                  </div>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-ink-light dark:text-paper/55">
                    Valid Until
                  </p>
                  <p className="mt-1.5 text-sm font-semibold text-ink dark:text-paper">
                    {expiryText}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-ink-light dark:text-paper/55">
                    Product Limit
                  </p>
                  <p className="mt-1.5 text-sm font-semibold text-ink dark:text-paper">
                    {usage.total_products} / {productLimit} Used
                  </p>
                </div>
              </div>
              {subscription?.isExpired && (
                <div className="mx-6 mb-5 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                  <span>
                    <strong>Plan expired:</strong> Your storefront is now on the <strong>10-product Free Forever</strong> tier. Any published products beyond the first 10 were moved to Draft, and new additions above 10 are paused.{" "}
                    {subscription.daysSinceExpiry >= 7
                      ? "Images for products beyond your first 10 created products have been removed from storage (product details remain saved)."
                      : subscription.imageCleanupAt
                        ? `Renew before ${new Date(subscription.imageCleanupAt).toLocaleDateString()} to avoid automatic image removal for products beyond your first 10.`
                        : ""}
                  </span>
                </div>
              )}
            </Card>

            {/* Usage */}
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <SummaryCard
                icon={Package}
                title="Products Used"
                value={`${usage.total_products} / ${productLimit}`}
              />
              <SummaryCard
                icon={ShoppingBag}
                title="Orders This Month"
                value={usage.monthly_orders}
              />
              <SummaryCard
                icon={Store}
                title="Active Stores"
                value={usage.total_stores}
              />
              <SummaryCard
                icon={Calendar}
                title="Plan Expires"
                value={expiryText}
              />
            </div>

            {/* Plans */}
            <div id="available-plans">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-ink dark:text-paper">
                  Available Plans
                </h2>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/30 bg-teal-500/15 px-3.5 py-1.5 text-xs font-semibold text-teal-700 dark:border-teal-400/30 dark:text-teal-200">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  No Auto-Deduction · Manual One-Time UPI Only
                </span>
              </div>
              <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {plans.map((plan) => {
                  const isCurrent = subscription?.plan_id === plan.id && !subscription?.isExpired;
                  return (
                    <PricingCard
                      key={plan.id}
                      name={plan.name}
                      price={plan.price}
                      period={plan.period}
                      features={plan.features}
                      highlighted={plan.highlighted}
                      buttonLabel={
                        initiatingPlanId === plan.id
                          ? "Preparing QR..."
                          : isCurrent
                            ? "Current Plan"
                            : plan.id === "free-forever"
                              ? "Included Forever"
                              : plan.isFree
                                ? subscription?.hasClaimedFreeTrial
                                  ? "Already Claimed"
                                  : "Claim 30-Day Free Plan"
                                : `Pay ${plan.price} via UPI`
                      }
                      onAction={() => handlePlanAction(plan)}
                    />
                  );
                })}
              </div>
            </div>

            {/* Payment History */}
            <Card className="overflow-hidden">
              <div className="border-b border-ink/8 px-5 py-4 dark:border-paper/10">
                <h2 className="font-display text-base font-semibold text-ink dark:text-paper">
                  Payment & Verification History
                </h2>
              </div>
              <div className="max-h-[480px] overflow-auto">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-white dark:bg-night-card">
                    <tr className="border-b border-ink/8 text-xs uppercase tracking-wide text-ink/45 dark:border-paper/10 dark:text-paper/45">
                      <th className="px-4 py-3 font-semibold">Reference</th>
                      <th className="px-4 py-3 font-semibold">Plan</th>
                      <th className="px-4 py-3 font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">UTR</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-dashed divide-ink/8 dark:divide-paper/10">
                    {requests.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-8 text-center text-sm text-ink-light dark:text-paper/55"
                        >
                          No paid subscription transactions yet.
                        </td>
                      </tr>
                    ) : (
                      requests.map((req) => (
                        <tr key={req.request_id}>
                          <td className="px-4 py-3 font-mono text-xs font-medium text-ink dark:text-paper">
                            {req.reference_code}
                          </td>
                          <td className="px-4 py-3 text-ink dark:text-paper">
                            {req.plan_name}
                          </td>
                          <td className="px-4 py-3 font-semibold text-ink dark:text-paper">
                            ₹{req.amount_inr}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-ink-light dark:text-paper/65">
                            {req.utr_number || "Awaiting UTR"}
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1 rounded-full bg-ink/5 px-2.5 py-0.5 text-xs font-semibold capitalize text-ink dark:bg-paper/10 dark:text-paper">
                              {req.status === "approved" && (
                                <CheckCircle2 className="h-3 w-3 text-teal-500" />
                              )}
                              {req.status === "pending_verification" && (
                                <Clock className="h-3 w-3 text-amber-500" />
                              )}
                              {req.status.replace("_", " ")}
                            </span>
                            {req.admin_note && req.status === "rejected" && (
                              <p className="mt-1 text-[11px] text-red-500">
                                {req.admin_note}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-ink-light dark:text-paper/60">
                            {new Date(req.created_at).toLocaleDateString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              {subscription?.isExpired && (
                <div className="mx-6 mb-5 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                  <span>
                    <strong>Plan expired:</strong> Your storefront is now on the <strong>10-product Free Forever</strong> tier. Any published products beyond the first 10 were moved to Draft, and new additions above 10 are paused.{" "}
                    {subscription.daysSinceExpiry >= 7
                      ? "Images for products beyond your first 10 created products have been removed from storage (product details remain saved)."
                      : subscription.imageCleanupAt
                        ? `Renew before ${new Date(subscription.imageCleanupAt).toLocaleDateString()} to avoid automatic image removal for products beyond your first 10.`
                        : ""}
                  </span>
                </div>
              )}
            </Card>
          </div>
        </main>
      </div>

      {/* Claim 30-Day Free Plan Confirmation Modal */}
      {claimModalPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-ink/10 bg-paper p-6 shadow-2xl dark:border-paper/15 dark:bg-night-card">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-semibold text-ink dark:text-paper">
                  Claim {claimModalPlan.name}?
                </h3>
                <p className="text-xs text-ink-light dark:text-paper/60">
                  One-time 30-day free trial for your store
                </p>
              </div>
              <button
                type="button"
                onClick={() => setClaimModalPlan(null)}
                className="rounded-lg p-1.5 text-ink/50 hover:bg-ink/5 dark:text-paper/50 dark:hover:bg-paper/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 rounded-xl border border-teal-500/20 bg-teal-500/5 p-4 text-xs leading-relaxed text-ink dark:text-paper/85">
              <p className="font-semibold text-teal-700 dark:text-teal-300">
                Please read before claiming:
              </p>
              <ul className="list-disc space-y-1.5 pl-4">
                <li>
                  Activates <strong>immediately</strong> and gives you up to <strong>50 products for 30 days</strong> at ₹0.
                </li>
                <li>
                  This free plan can only be claimed <strong>once</strong> per account and expires in 30 days.
                </li>
                <li>
                  If you do not purchase a paid plan after 30 days, your store automatically returns to the <strong>10-product Free Forever</strong> tier and excess published products are moved to Draft.
                </li>
                <li>
                  If no plan is renewed within <strong>7 days after expiry</strong>, images of products beyond your first 10 created products will be deleted from storage (product details remain saved).
                </li>
                <li>
                  <strong>No auto-deduction:</strong> No autopay mandate is created, and no money will ever be deducted automatically when the plan expires.
                </li>
              </ul>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setClaimModalPlan(null)}
                disabled={claimingTrial}
                className="rounded-xl border border-ink/10 px-4 py-2 text-xs font-semibold text-ink/70 transition hover:bg-ink/5 dark:border-paper/15 dark:text-paper/75 dark:hover:bg-paper/10"
              >
                Cancel
              </button>
              <Button
                type="button"
                disabled={claimingTrial}
                onClick={handleConfirmClaimFreePlan}
              >
                {claimingTrial ? "Activating..." : "Activate 30-Day Free Plan"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Active Paid Plan Notice Modal (Before Stacking Another Paid Plan) */}
      {stackConfirmPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-ink/10 bg-paper p-6 shadow-2xl dark:border-paper/15 dark:bg-night-card">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-semibold text-ink dark:text-paper">
                  You Already Have an Active Paid Plan
                </h3>
                <p className="text-xs text-ink-light dark:text-paper/60">
                  Current plan: {subscription?.plan_name} (valid until {expiryText})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStackConfirmPlan(null)}
                className="rounded-lg p-1.5 text-ink/50 hover:bg-ink/5 dark:text-paper/50 dark:hover:bg-paper/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 rounded-xl border border-teal-500/20 bg-teal-500/5 p-4 text-xs leading-relaxed text-ink dark:text-paper/85">
              <p>
                You can still purchase <strong>{stackConfirmPlan.name} ({stackConfirmPlan.price})</strong> now.
              </p>
              <ul className="list-disc space-y-1.5 pl-4">
                <li>
                  The new plan&apos;s validity will be <strong>activated after your current plan expires on {expiryText}</strong>, so you will not lose any remaining days.
                </li>
                <li>
                  <strong>No auto-deduction:</strong> This is a one-time manual UPI payment — CartGalaxy never auto-debits money when a plan expires.
                </li>
              </ul>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setStackConfirmPlan(null)}
                className="rounded-xl border border-ink/10 px-4 py-2 text-xs font-semibold text-ink/70 transition hover:bg-ink/5 dark:border-paper/15 dark:text-paper/75 dark:hover:bg-paper/10"
              >
                Cancel
              </button>
              <Button
                type="button"
                onClick={() => {
                  const chosen = stackConfirmPlan;
                  setStackConfirmPlan(null);
                  startPaymentSession(chosen);
                }}
              >
                Continue to Pay {stackConfirmPlan.price}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Secure UPI QR Payment Modal */}
      {paymentSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-ink/10 bg-paper p-6 shadow-2xl dark:border-paper/15 dark:bg-night-card">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-semibold text-ink dark:text-paper">
                  Pay ₹{paymentSession.amount_inr} via UPI
                </h3>
                <p className="text-xs text-ink-light dark:text-paper/60">
                  {paymentSession.plan_name} · Up to {paymentSession.product_limit} products
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentSession(null)}
                className="rounded-lg p-1.5 text-ink/50 hover:bg-ink/5 dark:text-paper/50 dark:hover:bg-paper/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Payment Mode Selector */}
            <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-ink/10 bg-ink/[0.03] p-1 dark:border-paper/10 dark:bg-paper/[0.04]">
              <button
                type="button"
                onClick={() => setPaymentMode("upi_app")}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  paymentMode === "upi_app"
                    ? "bg-teal-500 text-white shadow-sm"
                    : "text-ink/70 hover:text-ink dark:text-paper/70 dark:hover:text-paper"
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                UPI App (Mobile)
              </button>
              <button
                type="button"
                onClick={() => setPaymentMode("qr")}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  paymentMode === "qr"
                    ? "bg-teal-500 text-white shadow-sm"
                    : "text-ink/70 hover:text-ink dark:text-paper/70 dark:hover:text-paper"
                }`}
              >
                <QrCode className="h-3.5 w-3.5" />
                Scan QR Code
              </button>
            </div>

            {paymentMode === "upi_app" ? (
              <div className="mt-4 space-y-3">
                <a
                  href={paymentSession.upi_uri}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-500 px-4 py-3 text-sm font-semibold text-white shadow-sm shadow-teal-700/20 transition hover:bg-teal-600"
                >
                  <ExternalLink className="h-4 w-4" />
                  Open UPI App & Pay ₹{paymentSession.amount_inr}
                </a>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(paymentSession.upi_id, "UPI ID")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-ink/15 px-3 py-2 text-xs font-semibold text-ink/80 transition hover:bg-ink/5 dark:border-paper/15 dark:text-paper/80 dark:hover:bg-paper/10"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy UPI ID
                  </button>
                  {qrDataUrl && (
                    <button
                      type="button"
                      onClick={handleDownloadQr}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-ink/15 px-3 py-2 text-xs font-semibold text-ink/80 transition hover:bg-ink/5 dark:border-paper/15 dark:text-paper/80 dark:hover:bg-paper/10"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download QR
                    </button>
                  )}
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                  <span>
                    <strong>If your UPI app blocks this link</strong> (NPCI security rule on direct browser links): tap{" "}
                    <strong>Download QR</strong> above and choose{" "}
                    <strong>Scan / Upload from Gallery</strong> inside GPay, PhonePe, or Paytm — or copy the UPI ID{" "}
                    <span className="font-mono font-semibold">{paymentSession.upi_id}</span> and pay{" "}
                    <strong>₹{paymentSession.amount_inr}</strong> manually.
                  </span>
                </div>
              </div>
            ) : (
              qrDataUrl && (
                <div className="mt-4 flex flex-col items-center rounded-2xl border border-ink/10 bg-white p-4">
                  <img
                    src={qrDataUrl}
                    alt="CartGalaxy Verified UPI QR"
                    className="h-48 w-48"
                  />
                  <p className="mt-2 text-center text-xs font-semibold text-gray-800">
                    Payee: {paymentSession.payee_name}
                  </p>
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-gray-600">
                    <span className="font-mono">{paymentSession.upi_id}</span>
                    <button
                      type="button"
                      onClick={() => copyText(paymentSession.upi_id, "UPI ID")}
                      className="rounded p-1 hover:bg-gray-100"
                      title="Copy UPI ID"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadQr}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-semibold text-gray-700 transition hover:bg-gray-100"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download QR Code
                  </button>
                </div>
              )
            )}

            <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-teal-500/10 p-3 text-xs text-teal-800 dark:text-teal-200">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Verify the payee name <strong>{paymentSession.payee_name}</strong>{" "}
                and exact amount <strong>₹{paymentSession.amount_inr}</strong> in
                your UPI app before entering your UPI PIN.{" "}
                <strong>No auto-deduction:</strong> one-time manual payment only.
                {hasActivePaidPlan
                  ? ` Your new plan validity will be added after your current plan expires on ${expiryText}.`
                  : ""}
              </span>
            </div>

            <form onSubmit={handleSubmitUtr} className="mt-4 space-y-3">
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold uppercase tracking-wide text-ink/60 dark:text-paper/60">
                    12-Digit UPI UTR / Reference Number <span className="text-teal-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowUtrHelp((prev) => !prev)}
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-teal-600 transition hover:bg-teal-500/10 dark:text-teal-300"
                  >
                    <Info className="h-3.5 w-3.5" />
                    Where to find?
                  </button>
                </div>

                {showUtrHelp && (
                  <div className="mb-2.5 rounded-xl border border-teal-500/20 bg-teal-500/5 p-3 text-xs leading-relaxed text-ink-light dark:text-paper/75">
                    <p className="font-semibold text-ink dark:text-paper">
                      Enter the 12-digit numeric UTR / UPI Reference ID from your payment receipt:
                    </p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4">
                      <li>
                        <strong>Google Pay (GPay):</strong> Open the payment → copy <strong>UPI Transaction ID</strong>
                      </li>
                      <li>
                        <strong>PhonePe:</strong> Open the payment → copy <strong>UTR</strong>
                      </li>
                      <li>
                        <strong>Paytm:</strong> Open the payment → copy <strong>UPI Ref No</strong>
                      </li>
                      <li>
                        <strong>BHIM / Bank App:</strong> Copy <strong>UTR / RRN / Ref No</strong> (10–22 chars)
                      </li>
                    </ul>
                  </div>
                )}

                <input
                  maxLength={22}
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                  placeholder="e.g. 432198765432"
                  className="w-full rounded-xl border border-ink/15 bg-transparent px-3.5 py-2.5 font-mono text-sm text-ink focus:border-teal-500 focus:outline-none dark:border-paper/20 dark:text-paper"
                />
              </div>

              <Button
                type="submit"
                disabled={submittingUtr}
                className="w-full disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submittingUtr
                  ? "Submitting Reference..."
                  : "Submit Payment Reference"}
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Subscriptions;
