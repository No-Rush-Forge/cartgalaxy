import { useContext } from "react";
import { Menu } from "lucide-react";
import { AuthContext } from "@/context/AuthContext";
import cartGalaxyLogo from "@/assets/cartgalaxy-logo.jpg";

/**
 * Sticky top navbar shown on mobile and tablet viewports for dashboard pages.
 */
export function MobileNavbar({ onMenuClick, subtitle }) {
  const { domainName } = useContext(AuthContext);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-ink/8 bg-paper px-4 dark:border-paper/10 dark:bg-night sm:px-8 lg:hidden">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-0.5 ring-1 ring-ink/10 dark:ring-paper/15">
          <img
            src={cartGalaxyLogo}
            alt={`${domainName || "CartGalaxy"} logo`}
            className="h-full w-full object-contain"
          />
        </span>
        <div className="min-w-0">
          <p className="truncate font-display text-base font-semibold text-ink dark:text-paper">
            {domainName || "CartGalaxy"}
          </p>
          {subtitle && (
            <p className="truncate text-[10px] font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-100">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onMenuClick}
        aria-label="Open menu"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-ink/10 text-ink/70 transition hover:bg-ink/5 dark:border-paper/10 dark:text-paper/70 dark:hover:bg-paper/10"
      >
        <Menu className="h-5 w-5" />
      </button>
    </header>
  );
}
