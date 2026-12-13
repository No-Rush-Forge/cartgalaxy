import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Info,
  ExternalLink,
  X,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export const OPTIMIZER_URL = "https://nrf-optimizer.vercel.app/";

const PRESET_DETAILS = {
  avatar: {
    name: "Avatar / Profile",
    ratio: "1:1 Square",
    dimensions: "512 × 512 px",
    tip: "Best for store logos and seller profile avatars. Use WEBP (Recommended) or PNG/JPEG under 2 MB.",
  },
  banner: {
    name: "Store Banner",
    ratio: "3:1 Landscape",
    dimensions: "1920 × 640 px",
    tip: "Keep key text & logos inside the center safe zone so mobile screens don't clip them.",
  },
  product: {
    name: "Product Image",
    ratio: "1:1 Square",
    dimensions: "1200 × 1200 px",
    tip: "Use Fit & Pad to show the entire product without cropping, or Crop to Fill for uniform product cards.",
  },
};

/**
 * Inline image-compression helper with an info ("i") trigger, validation guidance,
 * and a detailed modal linking directly to NRF Optimizer's CartGalaxy Store section.
 */
export function ImageUploadHelp({
  preset = "avatar",
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  validationError = "",
  onClearError,
  className = "",
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;

  const setOpen = (next) => {
    if (!next) {
      onClearError?.();
    }
    if (isControlled) {
      controlledOnOpenChange?.(next);
    } else {
      setInternalOpen(next);
    }
  };

  const details = PRESET_DETAILS[preset] || PRESET_DETAILS.avatar;

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-start gap-2 text-xs text-ink-light dark:text-paper/60">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Image compression and size guide"
          title="How to compress & prepare images for CartGalaxy"
          className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-teal-500/30 bg-teal-50 text-teal-600 transition hover:bg-teal-500 hover:text-white dark:border-teal-400/30 dark:bg-teal-500/10 dark:text-teal-300 dark:hover:bg-teal-500 dark:hover:text-white"
        >
          <Info className="h-3.5 w-3.5" />
        </button>

        <p className="leading-relaxed">
          Max 2 MB (JPG, PNG, WEBP). Need to resize or compress?{" "}
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="font-semibold text-teal-600 underline-offset-2 hover:underline dark:text-teal-300"
          >
            Use CartGalaxy Image Compressor
          </button>
        </p>
      </div>

      {validationError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/25 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
        >
          <div className="flex min-w-0 items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span className="break-words font-medium">{validationError}</span>
          </div>

          <button
            type="button"
            onClick={() => setOpen(true)}
            className="shrink-0 font-semibold underline underline-offset-2 hover:opacity-80"
          >
            Compress Image →
          </button>
        </div>
      )}

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/45 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[88dvh] w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-3xl border border-ink/8 bg-paper shadow-2xl data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 dark:border-paper/10 dark:bg-night-card">
            {/* Fixed Header */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-ink/8 px-4 py-4 dark:border-paper/10 sm:px-6">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-300">
                  <Sparkles className="h-4 w-4" />
                </span>
                <Dialog.Title className="truncate font-display text-base font-semibold text-ink dark:text-paper sm:text-lg">
                  Compress & Prepare Your Image
                </Dialog.Title>
              </div>
              <Dialog.Close
                aria-label="Close help dialog"
                className="rounded-full p-1.5 text-ink/60 transition hover:bg-ink/5 dark:text-paper/60 dark:hover:bg-paper/10"
              >
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 text-sm sm:px-6">
              {validationError && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-red-500/25 bg-red-50 p-3.5 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">Upload validation failed</p>
                    <p className="mt-0.5 leading-relaxed">{validationError}</p>
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-teal-500/20 bg-teal-50/70 p-4 dark:border-teal-500/20 dark:bg-teal-500/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                    Recommended CartGalaxy Preset
                  </p>
                  <span className="rounded-full bg-teal-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-teal-700 dark:text-teal-200">
                    Limit: &lt; 2 MB
                  </span>
                </div>
                <p className="mt-2 font-display text-base font-semibold text-ink dark:text-paper">
                  {details.name} ({details.ratio})
                </p>
                <p className="mt-0.5 font-mono text-xs text-ink-light dark:text-paper/70">
                  Target Dimensions: {details.dimensions}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-ink-light dark:text-paper/65">
                  {details.tip}
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink/50 dark:text-paper/50">
                  How to compress & download
                </p>
                <ol className="space-y-2.5 text-xs leading-relaxed text-ink-light dark:text-paper/75">
                  <li className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink/8 font-mono text-[11px] font-semibold text-ink dark:bg-paper/10 dark:text-paper">
                      1
                    </span>
                    <span>
                      Open <strong>NRF Browser Image Optimizer</strong> and switch to the{" "}
                      <strong>CartGalaxy Store</strong> tab at the top right (runs locally in your browser — no upload to any external server).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink/8 font-mono text-[11px] font-semibold text-ink dark:bg-paper/10 dark:text-paper">
                      2
                    </span>
                    <span>
                      Select the <strong>{details.name}</strong> card ({details.dimensions}).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink/8 font-mono text-[11px] font-semibold text-ink dark:bg-paper/10 dark:text-paper">
                      3
                    </span>
                    <span>
                      Upload your photo, choose <strong>WEBP (Recommended)</strong> (or JPEG/PNG) and pick{" "}
                      <strong>Fit &amp; Pad</strong> or <strong>Crop to Fill</strong> using the Live Crop &amp; Proportion Preview.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink/8 font-mono text-[11px] font-semibold text-ink dark:bg-paper/10 dark:text-paper">
                      4
                    </span>
                    <span>
                      Click <strong>Download</strong> to save the optimized &lt; 2 MB image, then upload it here.
                    </span>
                  </li>
                </ol>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-dashed border-ink/15 px-3.5 py-2.5 text-xs text-ink-light dark:border-paper/15 dark:text-paper/65">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-500" />
                <span>Supported formats in CartGalaxy: JPG, PNG, and WEBP (max 2 MB).</span>
              </div>
            </div>

            {/* Fixed Footer */}
            <div className="flex shrink-0 flex-col gap-2.5 border-t border-ink/8 px-4 py-4 dark:border-paper/10 sm:flex-row sm:px-6">
              <a
                href={OPTIMIZER_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1"
              >
                <Button type="button" className="w-full">
                  <ExternalLink className="h-4 w-4" />
                  Open CartGalaxy Compressor
                </Button>
              </a>
              <Button
                type="button"
                variant="outline"
                className="sm:w-auto"
                onClick={() => setOpen(false)}
              >
                Close
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
