import { useEffect } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import { AlertTriangle } from "lucide-react";

function ConfirmToastEscapeListener({ toastId }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        toast.remove(toastId);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toastId]);
  return null;
}

/**
 * Displays a confirmation toast with a warning message before logging out.
 */
export function showLogoutConfirmToast({
  id = "confirm-logout",
  title = "Log out of your account?",
  warning,
  confirmLabel = "Log out",
  confirmVariant = "danger",
  onConfirm,
}) {
  toast.custom(
    (t) => (
      <>
        <ConfirmToastEscapeListener toastId={t.id} />
        {typeof document !== "undefined" &&
          createPortal(
            <div
              aria-hidden="true"
              data-confirm-toast="true"
              onClick={() => toast.remove(t.id)}
              className="fixed inset-0 z-[9998] bg-ink/25 backdrop-blur-[3px] dark:bg-black/45"
            />,
            document.body
          )}
        <div
          role="alertdialog"
          aria-modal="true"
          data-confirm-toast="true"
          className="pointer-events-auto relative z-[9999] w-[90vw] max-w-xs rounded-2xl border border-amber-500/30 bg-paper p-3.5 shadow-2xl ring-1 ring-ink/5 dark:border-amber-400/25 dark:bg-night-card dark:ring-paper/10"
        >
          <div className="flex items-start gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="h-4 w-4" />
            </span>

            <div className="min-w-0 flex-1">
              <p className="font-display text-sm font-semibold text-ink dark:text-paper">
                {title}
              </p>
              <p className="mt-0.5 text-xs leading-snug text-ink-light dark:text-paper/65">
                {warning}
              </p>

              <div className="mt-2.5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => toast.remove(t.id)}
                  className="rounded-lg border border-ink/15 px-2.5 py-1 text-xs font-semibold text-ink transition hover:bg-ink/5 dark:border-paper/15 dark:text-paper dark:hover:bg-paper/10"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    toast.remove(t.id);
                    onConfirm?.();
                  }}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold text-white transition ${
                    confirmVariant === "primary"
                      ? "bg-teal-600 hover:bg-teal-700"
                      : "bg-red-600 hover:bg-red-700"
                  }`}
                >
                  {confirmLabel}
                </button>
              </div>
            </div>
          </div>
        </div>
      </>
    ),
    {
      id,
      duration: Infinity,
      position: "top-right",
    }
  );
}

export const showConfirmToast = showLogoutConfirmToast;
