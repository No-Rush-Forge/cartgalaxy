import { Button } from "@/components/ui/button";
import cartGalaxyLogo from "@/assets/cartgalaxy-logo.jpg";

export default function AuthShell({ topLinkLabel, topLinkAction, children }) {
  return (
    <div className="flex min-h-screen flex-col bg-textured text-ink dark:bg-night dark:text-paper">
      <header className="container flex h-16 items-center justify-between">
        <a href="/" className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-0.5 ring-1 ring-ink/10 dark:ring-paper/15">
            <img
              src={cartGalaxyLogo}
              alt="CartGalaxy logo"
              className="h-full w-full object-contain"
            />
          </span>
          CartGalaxy
        </a>
        {topLinkLabel && (
          <Button variant="ghost" size="sm" onClick={topLinkAction}>
            {topLinkLabel}
          </Button>
        )}
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-5 sm:py-10">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
