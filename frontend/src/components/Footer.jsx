import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import { NavLink } from "react-router-dom";
import cartGalaxyFullLogo from "@/assets/cartgalaxy-logo-full.jpg";


const QUICK_LINKS = [
  { label: "Home", to: "/" },
  { label: "Features", to: "/features" },
  { label: "Pricing", to: "/pricing" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
];

const SOCIALS = [
  // { icon: Instagram, label: "Instagram", href: "#" },
  // { icon: Twitter, label: "Twitter", href: "#" },
  // // { icon: Facebook, label: "Facebook", href: "#" },
  // { icon: Linkedin, label: "LinkedIn", href: "#" },
];

const Footer = () => {

  const { domainName } = useContext(AuthContext);
  

  return (
    <footer className="bg-textured border-t border-ink/8 dark:border-paper/10">
      <div className="container py-12 md:py-14">
        <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
          <div className="max-w-sm">
            <NavLink to="/" className="flex items-center gap-3 font-display text-lg font-semibold text-ink dark:text-paper">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white p-1 shadow-sm ring-1 ring-ink/10 dark:ring-paper/15">
                <img
                  src={cartGalaxyFullLogo}
                  alt={`${domainName || "CartGalaxy"} — The Commerce Universe`}
                  className="h-full w-full object-contain"
                />
              </span>
              <span>
                <span className="block leading-tight">{domainName}</span>
                <span className="block text-[10px] font-medium uppercase tracking-widest text-ink-light dark:text-paper/55">
                  The Commerce Universe
                </span>
              </span>
            </NavLink>
            <p className="mt-3 text-sm leading-relaxed text-ink-light dark:text-paper/60">
              The simplest way for small businesses to sell online — manage products and customers
              in {domainName}, and receive orders straight on WhatsApp.
            </p>
          </div>

          <div className="flex flex-wrap items-start gap-10 sm:gap-14">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink/45 dark:text-paper/45">
                Quick Links
              </p>
              <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
                {QUICK_LINKS.map((link) => (
                  <li key={link.to}>
                    <NavLink
                      to={link.to}
                      end={link.to === "/"}
                      className="text-sm text-ink-light transition-colors hover:text-ink dark:text-paper/65 dark:hover:text-paper"
                    >
                      {link.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink/45 dark:text-paper/45">
                Legal
              </p>
              <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
                <li>
                  <NavLink
                    to="/terms"
                    className="text-sm text-ink-light transition-colors hover:text-ink dark:text-paper/65 dark:hover:text-paper"
                  >
                    Terms
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/privacy"
                    className="text-sm text-ink-light transition-colors hover:text-ink dark:text-paper/65 dark:hover:text-paper"
                  >
                    Privacy
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/prohibited-items"
                    className="text-sm text-ink-light transition-colors hover:text-ink dark:text-paper/65 dark:hover:text-paper"
                  >
                    Prohibited Items
                  </NavLink>
                </li>
              </ul>
            </div>

            {SOCIALS.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-ink/45 dark:text-paper/45">
                  Follow
                </p>
                <div className="mt-3 flex gap-2.5">
                  {SOCIALS.map((social) => {
                    const Icon = social.icon;
                    return (
                      <a
                        key={social.label}
                        href={social.href}
                        aria-label={social.label}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-ink/10 text-ink/60 transition-colors hover:border-teal-500/40 hover:bg-teal-50 hover:text-teal-600 dark:border-paper/15 dark:text-paper/60 dark:hover:bg-teal-500/10 dark:hover:text-teal-100"
                      >
                        <Icon className="h-4 w-4" />
                      </a>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center gap-1.5 border-t border-dashed border-ink/10 pt-6 text-center dark:border-paper/10">
          <p className="text-xs text-ink-light dark:text-paper/50">
            © {new Date().getFullYear()} {domainName}. All rights reserved.
          </p>
          <p className="text-[11px] text-ink-light/70 dark:text-paper/40">
            A product by No Rush Forge
          </p>
        </div>
      </div>
    </footer>
  );
}


export default Footer
