import { useEffect, useState } from "react";
import { Download, Menu, Moon, Search, ShoppingCart, Store, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useTheme } from "@/hooks/useTheme";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { useNavigate } from "react-router-dom";

export function StoreHeader({
  storeName,
  logoUrl,
  searchValue,
  onSearchChange,
  cartCount,
  onCartClick,

  // Customer authentication
  isCustomerAuthenticated,
  onLoginClick,
  onSignupClick,
  onLogoutClick,
}) {
  const { theme, toggleTheme } = useTheme();
  const { canInstall, promptInstall } = usePwaInstall();
  const navigate = useNavigate();

  const handleMyOrders = () => {
    setMobileOpen(false);
    const currentPath = window.location.pathname;
    navigate("/customer/orders", {
      state: currentPath.startsWith("/store/") ? { storePath: currentPath } : undefined,
    });
  };
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-colors ${scrolled
        ? "border-b border-ink/8 bg-paper dark:border-paper/10 dark:bg-night"
        : "border-b border-transparent bg-paper dark:bg-night"
        }`}
    >
      <div className="container flex h-16 items-center justify-between gap-2 sm:gap-4">
        <a
          href="#"
          className="flex min-w-0 items-center gap-2 font-display text-lg font-semibold tracking-tight text-ink dark:text-paper"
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

        <div className="hidden min-w-0 flex-1 items-center md:flex md:max-w-xs lg:max-w-sm">
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/35 dark:text-paper/35" />
            <input
              type="search"
              maxLength={100}
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search products…"
              className="w-full rounded-full border border-ink/10 bg-transparent py-2 pl-10 pr-3.5 text-sm text-ink placeholder:text-ink/35 transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-paper/15 dark:text-paper dark:placeholder:text-paper/30"
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {canInstall && (
            <button
              type="button"
              onClick={promptInstall}
              aria-label={`Install ${storeName || "Store"} app`}
              title={`Install ${storeName || "CartGalaxy"} App`}
              className="flex h-9 items-center gap-1.5 rounded-full border border-ink/10 px-2.5 text-xs font-semibold text-ink transition hover:bg-ink/5 dark:border-paper/15 dark:text-paper dark:hover:bg-paper/10"
            >
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt=""
                  className="h-5 w-5 shrink-0 rounded-full bg-white object-cover"
                />
              ) : (
                <Download className="h-3.5 w-3.5 text-teal-500" />
              )}
              <span className="hidden sm:inline">Install App</span>
            </button>
          )}

          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="hidden h-9 w-9 items-center justify-center rounded-full text-ink/70 transition hover:bg-ink/5 dark:text-paper/70 dark:hover:bg-paper/10 md:flex"
          >
            {theme === "dark" ? (
              <Sun className="h-[18px] w-[18px]" />
            ) : (
              <Moon className="h-[18px] w-[18px]" />
            )}
          </button>

          {/* Customer Authentication - Desktop */}
          <div className="hidden items-center gap-2 md:flex">
            {isCustomerAuthenticated ? (
              <>
                <Button variant="outline" size="sm" onClick={handleMyOrders}>
                  My Orders
                </Button>

                <Button variant="outline" size="sm" onClick={onLogoutClick}>
                  Logout
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" size="sm" onClick={onLoginClick}>
                  Login
                </Button>

                <Button
                  size="sm"
                  onClick={onSignupClick}
                  className="bg-teal-500 text-white hover:bg-teal-600"
                >
                  Sign Up
                </Button>
              </>
            )}
          </div>

          <button
            onClick={onCartClick}
            aria-label="Open cart"
            className="relative flex h-9 w-9 items-center justify-center rounded-full text-ink/70 transition hover:bg-ink/5 dark:text-paper/70 dark:hover:bg-paper/10"
          >
            <ShoppingCart className="h-5 w-5" />
            {cartCount > 0 && (
              <span className="absolute right-0 top-0 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-teal-500 px-1 font-mono text-[9px] font-bold leading-none text-white ring-2 ring-paper dark:ring-night">
                {cartCount}
              </span>
            )}
          </button>

          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <button
                aria-label="Open menu"
                className="flex h-9 w-9 items-center justify-center rounded-full text-ink/70 dark:text-paper/70 md:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
            </SheetTrigger>
            <SheetContent className="gap-4">
              <div className="flex items-center gap-2 pr-8">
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
                <span className="truncate font-display text-base font-semibold text-ink dark:text-paper">
                  {storeName}
                </span>
              </div>

              <div className="mt-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/35 dark:text-paper/35" />
                  <input
                    type="search"
                    maxLength={100}
                    value={searchValue}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Search products…"
                    className="w-full rounded-full border border-ink/10 bg-transparent py-2.5 pl-10 pr-3.5 text-sm text-ink placeholder:text-ink/35 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-paper/15 dark:text-paper dark:placeholder:text-paper/35"
                  />
                </div>
              </div>

              {/* Customer Authentication & Theme - Mobile */}
              <div className="mt-2 flex flex-col gap-2.5">
                {isCustomerAuthenticated ? (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={handleMyOrders}
                  >
                    My Orders
                  </Button>
                ) : (
                  <>
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => {
                        setMobileOpen(false);
                        onLoginClick?.();
                      }}
                    >
                      Login
                    </Button>

                    <Button
                      className="w-full bg-teal-500 text-white hover:bg-teal-600"
                      onClick={() => {
                        setMobileOpen(false);
                        onSignupClick?.();
                      }}
                    >
                      Sign Up
                    </Button>
                  </>
                )}

                <Button
                  variant="outline"
                  className="w-full"
                  onClick={toggleTheme}
                >
                  {theme === "dark" ? (
                    <Sun className="h-4 w-4" />
                  ) : (
                    <Moon className="h-4 w-4" />
                  )}
                  {theme === "dark" ? "Light Mode" : "Dark Mode"}
                </Button>
              </div>

              {isCustomerAuthenticated && (
                <Button
                  variant="outline"
                  className="mt-auto w-full"
                  onClick={() => {
                    setMobileOpen(false);
                    onLogoutClick?.();
                  }}
                >
                  Logout
                </Button>
              )}
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
