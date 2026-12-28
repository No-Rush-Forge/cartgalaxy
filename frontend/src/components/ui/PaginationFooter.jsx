import { ChevronLeft, ChevronRight } from "lucide-react";

export function PaginationFooter({
  page = 1,
  totalPages = 1,
  total = 0,
  loading = false,
  onPageChange,
}) {
  if (total <= 0 && totalPages <= 1) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-ink/10 px-4 py-3 text-xs dark:border-paper/10">
      <span className="text-ink-light dark:text-paper/60">
        Page {page} of {Math.max(1, totalPages)}
        {total > 0 ? ` · ${total} total` : ""}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1 || loading}
          onClick={() => onPageChange?.(Math.max(1, page - 1))}
          className="inline-flex items-center gap-1 rounded-xl border border-ink/10 px-3 py-1.5 font-semibold text-ink/75 transition hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-45 dark:border-paper/15 dark:text-paper/75 dark:hover:bg-paper/10"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Back
        </button>
        <button
          type="button"
          disabled={page >= totalPages || loading}
          onClick={() => onPageChange?.(Math.min(totalPages, page + 1))}
          className="inline-flex items-center gap-1 rounded-xl border border-ink/10 px-3 py-1.5 font-semibold text-ink/75 transition hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-45 dark:border-paper/15 dark:text-paper/75 dark:hover:bg-paper/10"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
