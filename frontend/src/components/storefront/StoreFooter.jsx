import { Store } from "lucide-react";

const QUICK_LINKS = [
  { label: "Home", href: "#home" },
  { label: "Products", href: "#products" },
  { label: "About", href: "#about" },
  { label: "Contact", href: "#contact" },
];

export function StoreFooter({ storeName, logoUrl }) {
  return (
    <footer className="bg-textured border-t border-ink/8 dark:border-paper/10">
      <div className="container py-12">
        <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:justify-between sm:text-left">
          <a
            href="#"
            className="flex min-w-0 max-w-full items-center gap-2 font-display text-lg font-semibold text-ink dark:text-paper"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-teal-500 text-white">
  {logoUrl ? (
    <img
      src={logoUrl}
      alt={`${storeName} logo`}
      className="h-full w-full object-contain"
    />
  ) : (
    <Store className="h-[18px] w-[18px]" strokeWidth={2.25} />
  )}
</span>
            <span className="truncate">{storeName}</span>
          </a>

          <nav className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            {QUICK_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm text-ink-light transition-colors hover:text-ink dark:text-paper/65 dark:hover:text-paper"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="mt-8 flex flex-col items-center gap-1.5 border-t border-dashed border-ink/10 pt-6 text-center dark:border-paper/10">
          <p className="break-words text-xs text-ink-light dark:text-paper/55">
            © {new Date().getFullYear()} {storeName}. All rights reserved.
          </p>
          <p className="text-[11px] text-ink-light/70 dark:text-paper/40">
            Powered by CartGalaxy · Built by No Rush Forge
          </p>
        </div>
      </div>
    </footer>
  );
}
