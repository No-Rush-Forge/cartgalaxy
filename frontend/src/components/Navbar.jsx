import { useContext, useEffect, useState } from "react";
import { LogOut, Menu, Moon, Sun, User } from "lucide-react";
import cartGalaxyLogo from "@/assets/cartgalaxy-logo.jpg";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useTheme } from "@/hooks/useTheme";
import { AuthContext } from "../context/AuthContext";
import { NavLink } from "react-router-dom";

const NAV_LINKS = [
  { label: "Home", to: "/" },
  { label: "Features", to: "/features" },
  { label: "Pricing", to: "/pricing" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
];

const Navbar = ({ onLogin, onGetStarted }) => {
  const { domainName, user, token, logout, navigate } = useContext(AuthContext);
  const isLoggedIn = Boolean(token && user);
  const isAdmin = String(user?.role || "").toLowerCase() === "admin";
  const workspacePath = isAdmin ? "/admin" : "/dashboard";

  const { theme, toggleTheme } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-colors ${scrolled
        ? "border-b border-ink/8 bg-paper dark:border-paper/10 dark:bg-night"
        : "border-b border-transparent bg-transparent"
        }`}
    >
      <div className="container flex h-16 items-center justify-between gap-3">
        <NavLink
          to={isLoggedIn ? workspacePath : "/"}
          className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-0.5 ring-1 ring-ink/10 dark:ring-paper/15">
            <img
              src={cartGalaxyLogo}
              alt={`${domainName || "CartGalaxy"} logo`}
              className="h-full w-full object-contain"
            />
          </span>
          {domainName}
        </NavLink>

        <nav className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === "/"}
              className={({ isActive }) =>
                `text-sm font-medium transition-colors ${
                  isActive
                    ? "text-teal-600 dark:text-teal-300"
                    : "text-ink/70 hover:text-ink dark:text-paper/70 dark:hover:text-paper"
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="flex h-9 w-9 items-center justify-center rounded-full text-ink/70 transition hover:bg-ink/5 dark:text-paper/70 dark:hover:bg-paper/10"
          >
            {theme === "dark" ? (
              <Sun className="h-[18px] w-[18px]" />
            ) : (
              <Moon className="h-[18px] w-[18px]" />
            )}
          </button>

          {isLoggedIn ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(workspacePath)}
                className="max-w-[200px] gap-2"
              >
                <User className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" />
                <span className="truncate">{user.full_name || "Dashboard"}</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={logout}
                aria-label="Logout"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" onClick={onLogin}>
                Login
              </Button>
              <Button size="sm" onClick={onGetStarted}>
                Get Started
              </Button>
            </>
          )}
        </div>

        <div className="flex items-center gap-1 md:hidden">
          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="flex h-9 w-9 items-center justify-center rounded-full text-ink/70 dark:text-paper/70"
          >
            {theme === "dark" ? (
              <Sun className="h-[18px] w-[18px]" />
            ) : (
              <Moon className="h-[18px] w-[18px]" />
            )}
          </button>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button
                aria-label="Open menu"
                className="flex h-9 w-9 items-center justify-center rounded-full text-ink/70 dark:text-paper/70"
              >
                <Menu className="h-5 w-5" />
              </button>
            </SheetTrigger>
            <SheetContent>
              {isLoggedIn && (
                <div className="mt-6 flex items-center gap-3 rounded-2xl border border-ink/10 bg-ink/[0.03] p-3.5 dark:border-paper/10 dark:bg-paper/5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-300">
                    <User className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink dark:text-paper">
                      {user.full_name}
                    </p>
                    {user.email && (
                      <p className="truncate text-xs text-ink-light dark:text-paper/60">
                        {user.email}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className={`${isLoggedIn ? "mt-2" : "mt-8"} flex flex-col gap-1`}>
                {NAV_LINKS.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.to === "/"}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      `rounded-xl px-3 py-3 font-display text-lg font-medium transition ${
                        isActive
                          ? "bg-teal-500/10 text-teal-600 dark:text-teal-300"
                          : "text-ink hover:bg-ink/5 dark:text-paper dark:hover:bg-paper/10"
                      }`
                    }
                  >
                    {link.label}
                  </NavLink>
                ))}
              </div>

              <div className="mt-auto flex flex-col gap-3">
                {isLoggedIn ? (
                  <>
                    <Button
                      onClick={() => {
                        setOpen(false);
                        navigate(workspacePath);
                      }}
                    >
                      {isAdmin ? "Go to Admin Panel" : "Go to Dashboard"}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setOpen(false);
                        logout();
                      }}
                    >
                      <LogOut className="h-4 w-4" />
                      Logout
                    </Button>
                  </>
                ) : (
                  <>
                    <Button variant="outline" onClick={onLogin}>
                      Login
                    </Button>
                    <Button onClick={onGetStarted}>Get Started</Button>
                  </>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
