import { useEffect, useState } from "react";
import { Clock, Sparkles } from "lucide-react";

function formatCountdown(expiresAt) {
  if (!expiresAt) return null;
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return "Expired";

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  return `${days}d ${String(hours).padStart(2, "0")}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
}

export function PlanStatusPill({
  plan = "Free Forever",
  expiresAt = null,
  isFreeForever = true,
  isExpired = false,
  onClick,
}) {
  const [countdown, setCountdown] = useState(() => formatCountdown(expiresAt));

  useEffect(() => {
    if (!expiresAt || isFreeForever) {
      setCountdown(null);
      return undefined;
    }

    setCountdown(formatCountdown(expiresAt));
    const timer = setInterval(() => {
      setCountdown(formatCountdown(expiresAt));
    }, 1000);

    return () => clearInterval(timer);
  }, [expiresAt, isFreeForever]);

  const Tag = onClick ? "button" : "div";

  return (
    <Tag
      {...(onClick ? { type: "button", onClick } : {})}
      className={`flex w-full flex-col items-start gap-0.5 rounded-2xl border border-gold-500/25 bg-gold-100/90 px-3.5 py-2 text-left transition dark:border-gold-500/20 dark:bg-gold-500/10 sm:w-auto sm:items-end sm:text-right ${
        onClick ? "hover:bg-gold-100 dark:hover:bg-gold-500/15" : ""
      }`}
    >
      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gold-700 dark:text-gold-300 sm:text-xs">
        <Sparkles className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{isExpired ? `${plan} · Expired` : plan}</span>
      </span>

      {!isFreeForever && expiresAt && (
        <span className="inline-flex flex-wrap items-center gap-1 font-mono text-[11px] font-medium text-ink/75 dark:text-paper/75">
          <Clock className="h-3 w-3 shrink-0 text-teal-600 dark:text-teal-300" />
          {isExpired || countdown === "Expired"
            ? `Expired ${new Date(expiresAt).toLocaleDateString()}`
            : `Exp: ${new Date(expiresAt).toLocaleDateString()} · ${countdown}`}
        </span>
      )}

      {isFreeForever && (
        <span className="text-[11px] font-medium text-ink/65 dark:text-paper/65">
          10 Products · No Expiry
        </span>
      )}
    </Tag>
  );
}

export function DashboardHeader({
  userName,
  plan = "Free Forever",
  expiresAt = null,
  isFreeForever = true,
  isExpired = false,
  onPlanClick,
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h1 className="break-words text-balance font-display text-xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
          Welcome back, {userName}
        </h1>
        <p className="mt-1 text-xs text-ink-light dark:text-paper/65 sm:text-sm">
          Manage your profile and grow your online store.
        </p>
      </div>

      <div className="shrink-0">
        <PlanStatusPill
          plan={plan}
          expiresAt={expiresAt}
          isFreeForever={isFreeForever}
          isExpired={isExpired}
          onClick={onPlanClick}
        />
      </div>
    </div>
  );
}
