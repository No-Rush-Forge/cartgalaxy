import { Sparkles } from "lucide-react";

export function DashboardHeader({ userName, plan = "FREE" }) {
  return (
    <div className="flex items-start justify-between gap-3 sm:items-center">
      <div className="min-w-0 flex-1">
        <h1 className="text-balance font-display text-xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
          Welcome back, {userName}
        </h1>
        <p className="mt-1 text-xs text-ink-light dark:text-paper/65 sm:text-sm">
          Manage your profile and grow your online store.
        </p>
      </div>

      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-gold-500/20 bg-gold-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-gold-600 dark:border-gold-500/20 dark:bg-gold-500/10 dark:text-gold-400 sm:px-4 sm:py-1.5 sm:text-xs">
        <Sparkles className="h-3.5 w-3.5" />
        {plan} Plan
      </span>
    </div>
  );
}
