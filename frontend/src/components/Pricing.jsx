import { useContext, useEffect, useState } from "react";
import axios from "axios";
import { Check, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AuthContext } from "@/context/AuthContext";
import { ScrollReveal } from "@/components/ui/ScrollReveal";
import { Skeleton } from "@/components/ui/Skeleton";

const INCLUDED_ALL = [
  "Custom Store Link & Downloadable QR Code",
  "WhatsApp & CartGalaxy Dashboard Orders",
  "Delivery, Pickup & Cash / UPI / Bank / COD",
  "Custom Brand Colors & Light/Dark Theme",
  "OTP Verification & Automated Image Safety",
  "No Auto-Deduction · Renew Manually Anytime",
];

const Pricing = ({ onStartFree }) => {
  const { backendUrl } = useContext(AuthContext);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const baseUrl = backendUrl || import.meta.env.VITE_BACKEND_URL;
    if (!baseUrl) {
      setLoading(false);
      return undefined;
    }

    axios
      .get(`${baseUrl}/api/subscriptions/plans`)
      .then(({ data }) => {
        if (!active || !data?.success || !Array.isArray(data.data) || data.data.length === 0) {
          return;
        }
        setPlans(
          data.data.map((p) => ({
            id: p.id,
            name: p.name,
            price: `₹${p.amountInr}`,
            period: p.periodLabel,
            amountInr: p.amountInr,
            isFree: Boolean(p.isFree),
            highlighted: Boolean(p.highlighted),
            productLimit: `${p.productLimit} Products Max`,
            durationDays: p.durationDays,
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
      })
      .catch(() => {
        // Plans will remain empty if backend is unreachable
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [backendUrl]);

  const freeForeverPlan = plans.find((p) => p.id === "free-forever");
  const freeTrialPlan =
    plans.find((p) => p.id === "free-trial") ||
    plans.find((p) => (p.isFree || p.amountInr === 0) && p.id !== "free-forever");
  const paidPlans = plans.filter(
    (p) => p.id !== freeForeverPlan?.id && p.id !== freeTrialPlan?.id
  );

  return (
    <section id="pricing" className="py-16 md:py-24">
      <div className="container">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-100">
            Pricing
          </p>
          <h2 className="mt-3 text-balance font-display text-3xl font-semibold tracking-tight text-ink dark:text-paper sm:text-4xl">
            Start your first month free, grow at your pace
          </h2>
          <p className="mt-3 text-sm text-ink-light dark:text-paper/65 sm:text-base">
            Start with up to 10 products free forever, claim your one-time 30-day
            free trial for 50 products, or choose a simple pack.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-4 py-1.5 text-xs font-semibold text-teal-700 dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-200 sm:text-sm">
            <ShieldCheck className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" />
            <span>No Auto-Deduction · Pay manually via UPI only when you choose to renew</span>
          </div>
        </div>

        {loading ? (
          <>
            <div className="mx-auto mt-12 grid max-w-5xl gap-6 lg:grid-cols-2">
              {[0, 1].map((n) => (
                <Card key={n} className="p-6 space-y-4">
                  <Skeleton className="h-6 w-28" />
                  <Skeleton className="h-8 w-40" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                  <Skeleton className="h-10 w-full rounded-xl" />
                </Card>
              ))}
            </div>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((n) => (
                <Card key={n} className="p-6 space-y-4">
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-8 w-20" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-10 w-full rounded-xl" />
                </Card>
              ))}
            </div>
          </>
        ) : (
          <>
        {/* Free Plans: Free Forever + 30-Day Launch Offer */}
        <div className="mx-auto mt-12 grid max-w-5xl gap-6 lg:grid-cols-2">
          {freeForeverPlan && (
            <ScrollReveal direction="left">
            <Card className="flex h-full flex-col overflow-hidden border-ink/10 shadow-md transition-transform duration-300 hover:-translate-y-1 dark:border-paper/15">
              <div className="flex flex-wrap items-center justify-between gap-4 bg-ink/5 px-6 py-5 dark:bg-paper/5">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-200">
                    Always Free
                  </span>
                  <h3 className="mt-2 font-display text-2xl font-semibold text-ink dark:text-paper">
                    {freeForeverPlan.name}
                  </h3>
                  <p className="text-sm text-ink-light dark:text-paper/65">
                    {freeForeverPlan.productLimit} · No expiry, no card needed
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <span className="font-display text-4xl font-semibold text-ink dark:text-paper">
                    {freeForeverPlan.price}
                  </span>
                  <p className="text-xs text-ink-light dark:text-paper/60">
                    {freeForeverPlan.period}
                  </p>
                </div>
              </div>
              <div className="flex flex-1 flex-col justify-between gap-6 px-6 py-6">
                <ul className="space-y-2.5">
                  {freeForeverPlan.features.map((item) => (
                    <li
                      key={item}
                      className="flex items-center gap-2 text-sm text-ink dark:text-paper/85"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-100">
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
                <Button variant="outline" size="lg" className="w-full" onClick={onStartFree}>
                  Start Free Forever
                </Button>
              </div>
            </Card>
            </ScrollReveal>
          )}

          {freeTrialPlan && (
            <ScrollReveal direction="right" delay={120}>
            <Card className="flex h-full flex-col overflow-hidden border-teal-500/25 shadow-xl shadow-teal-900/10 transition-transform duration-300 hover:-translate-y-1">
              <div className="flex flex-wrap items-center justify-between gap-4 bg-teal-500 px-6 py-5 text-white">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider">
                    <Sparkles className="h-3 w-3" /> One-Time Claim
                  </span>
                  <h3 className="mt-2 font-display text-2xl font-semibold">
                    {freeTrialPlan.name}
                  </h3>
                  <p className="text-sm text-white/80">
                    {freeTrialPlan.productLimit} · Full storefront access for {freeTrialPlan.durationDays || 30} days
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <span className="font-display text-4xl font-semibold">
                    {freeTrialPlan.price}
                  </span>
                  <p className="text-xs text-white/80">{freeTrialPlan.period}</p>
                </div>
              </div>
              <div className="flex flex-1 flex-col justify-between gap-6 px-6 py-6">
                <ul className="space-y-2.5">
                  {freeTrialPlan.features.map((item) => (
                    <li
                      key={item}
                      className="flex items-center gap-2 text-sm text-ink dark:text-paper/85"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-100">
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
                <Button size="lg" className="w-full" onClick={onStartFree}>
                  Claim 1 Month Free
                </Button>
              </div>
            </Card>
            </ScrollReveal>
          )}
        </div>

        {/* Paid Plans Grid */}
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {paidPlans.map((plan, idx) => (
            <ScrollReveal key={plan.id} delay={idx * 80}>
            <Card
              className={`flex h-full flex-col p-6 transition-transform duration-300 hover:-translate-y-1 ${
                plan.highlighted
                  ? "border-teal-500/35 shadow-xl shadow-teal-900/10 ring-1 ring-teal-500/25"
                  : ""
              }`}
            >
              {plan.highlighted && (
                <span className="mb-3 inline-flex w-fit items-center rounded-full bg-teal-500 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white">
                  Popular
                </span>
              )}
              <p className="font-display text-lg font-semibold text-ink dark:text-paper">
                {plan.name}
              </p>
              <div className="mt-2 flex flex-wrap items-baseline gap-1">
                <span className="font-display text-3xl font-semibold text-ink dark:text-paper">
                  {plan.price}
                </span>
                <span className="text-xs text-ink-light dark:text-paper/60">
                  {plan.period}
                </span>
              </div>

              <ul className="mt-5 flex-1 space-y-2.5">
                {plan.features.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-center gap-2.5 text-sm text-ink dark:text-paper/85"
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-100">
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                    {feature}
                  </li>
                ))}
              </ul>

              <Button
                className="mt-6 w-full"
                variant={plan.highlighted ? "default" : "outline"}
                onClick={onStartFree}
              >
                Get Started
              </Button>
            </Card>
            </ScrollReveal>
          ))}
        </div>
          </>
        )}

        {/* Included Across All Plans */}
        <div className="mx-auto mt-12 max-w-4xl rounded-2xl border border-ink/8 bg-white/60 p-6 dark:border-paper/10 dark:bg-night-card/60">
          <p className="text-center text-xs font-semibold uppercase tracking-widest text-ink/50 dark:text-paper/50">
            Included in every CartGalaxy plan
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {INCLUDED_ALL.map((item) => (
              <div
                key={item}
                className="flex items-center gap-2 text-xs font-medium text-ink-light dark:text-paper/75"
              >
                <Check className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-300" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Pricing;
