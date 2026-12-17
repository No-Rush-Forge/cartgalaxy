import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ShieldCheck, FileText, Lock, Ban, X } from "lucide-react";

const POLICIES = {
  terms: {
    title: "Terms of Service",
    icon: FileText,
    updated: "December 2026",
    intro:
      "Welcome to CartGalaxy, operated by No Rush Forge. By creating an account, opening a storefront, or placing an order on CartGalaxy, you agree to these Terms of Service.",
    sections: [
      {
        heading: "1. Platform Role",
        body: "CartGalaxy provides software tools that enable independent store owners to showcase products and receive customer orders via their dashboard and WhatsApp. No Rush Forge is a technology provider and is not the seller, manufacturer, or delivery carrier of merchant products.",
      },
      {
        heading: "2. Store Owner Responsibilities",
        body: "Store owners are solely responsible for the legality, safety, pricing, tax compliance, authenticity, and fulfillment of all products listed in their stores, as well as the accuracy of their business details and uploaded images.",
      },
      {
        heading: "3. Account Suspension & Content Removal",
        body: "We reserve the right to remove any uploaded image, suspend any store, or deactivate any account that violates our Prohibited Items & Content Safety Policy, applicable laws, or abuses platform resources.",
      },
      {
        heading: "4. Service Availability",
        body: "CartGalaxy is provided on an 'as-is' and 'as-available' basis. We may perform scheduled maintenance or temporarily limit features to keep the platform secure.",
      },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    icon: Lock,
    updated: "December 2026",
    intro:
      "This Privacy Policy explains how CartGalaxy (operated by No Rush Forge) collects, uses, and protects your information.",
    sections: [
      {
        heading: "1. Information We Collect",
        body: "We collect account information you provide (such as name, email address, phone number, and store details), order and delivery details submitted during checkout, and technical logs needed for security and abuse prevention.",
      },
      {
        heading: "2. How We Use Information",
        body: "Your information is used strictly to authenticate your account, deliver one-time verification codes (OTP) and password resets, display your storefront, route customer orders to the store owner, and keep the platform safe.",
      },
      {
        heading: "3. Image & Content Safety",
        body: "Uploaded images are automatically sanitized (metadata/EXIF stripped) and checked for prohibited or illegal content before publication. Blocked attempts are logged for platform safety.",
      },
      {
        heading: "4. Data Protection",
        body: "Passwords and verification codes are securely hashed. We do not sell your personal information to third parties.",
      },
    ],
  },
  prohibited: {
    title: "Prohibited Items & Content Safety Policy",
    icon: Ban,
    updated: "December 2026",
    intro:
      "To keep CartGalaxy safe, lawful, and welcoming for everyone, the following items and images are strictly prohibited across all storefronts, logos, banners, and profiles.",
    sections: [
      {
        heading: "1. Illegal Goods & Contraband",
        body: "Illegal drugs, narcotics, controlled substances, firearms, ammunition, explosives, stolen property, counterfeit currency, forged documents, or any item illegal to sell under local or national law.",
      },
      {
        heading: "2. Adult & Exploitative Content",
        body: "Nudity, pornography, sexually explicit material, or any content involving the exploitation or endangerment of minors.",
      },
      {
        heading: "3. Violence, Hate & Scams",
        body: "Extreme violence, gore, self-harm imagery, hate symbols, extremist propaganda, phishing screenshots, or deceptive scam listings.",
      },
      {
        heading: "4. Enforcement",
        body: "Automated safety checks screen uploads before they go live, and administrators review flagged content. Violations result in immediate removal of the content and suspension of the store or account.",
      },
    ],
  },
};

export function LegalPolicy({ type = "terms" }) {
  const navigate = useNavigate();
  const policy = POLICIES[type] || POLICIES.terms;
  const Icon = policy.icon;

  const handleClose = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/");
    }
  };

  return (
    <div className="min-h-screen bg-paper px-4 py-10 text-ink dark:bg-night dark:text-paper sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-ink-light transition hover:text-ink dark:text-paper/65 dark:hover:text-paper"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to CartGalaxy
          </Link>

          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <Link
              to="/terms"
              className={`rounded-lg px-3 py-1.5 transition ${
                type === "terms"
                  ? "bg-teal-500 text-white"
                  : "bg-ink/5 text-ink/70 hover:bg-ink/10 dark:bg-paper/10 dark:text-paper/75"
              }`}
            >
              Terms
            </Link>
            <Link
              to="/privacy"
              className={`rounded-lg px-3 py-1.5 transition ${
                type === "privacy"
                  ? "bg-teal-500 text-white"
                  : "bg-ink/5 text-ink/70 hover:bg-ink/10 dark:bg-paper/10 dark:text-paper/75"
              }`}
            >
              Privacy
            </Link>
            <Link
              to="/prohibited-items"
              className={`rounded-lg px-3 py-1.5 transition ${
                type === "prohibited"
                  ? "bg-teal-500 text-white"
                  : "bg-ink/5 text-ink/70 hover:bg-ink/10 dark:bg-paper/10 dark:text-paper/75"
              }`}
            >
              Prohibited Items
            </Link>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close policy page"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ink/10 bg-ink/5 text-ink/70 transition hover:bg-ink/10 hover:text-ink dark:border-paper/15 dark:bg-paper/10 dark:text-paper/75 dark:hover:bg-paper/15 dark:hover:text-paper"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-8 rounded-2xl border border-ink/10 bg-white/70 p-6 shadow-sm dark:border-paper/10 dark:bg-night-card/70 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-300">
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-2xl font-semibold text-ink dark:text-paper">
                {policy.title}
              </h1>
              <p className="text-xs text-ink-light dark:text-paper/55">
                Last updated: {policy.updated} · No Rush Forge
              </p>
            </div>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-ink-light dark:text-paper/75">
            {policy.intro}
          </p>

          <div className="mt-6 space-y-5 border-t border-dashed border-ink/10 pt-6 dark:border-paper/10">
            {policy.sections.map((section) => (
              <section key={section.heading}>
                <h2 className="text-sm font-semibold text-ink dark:text-paper">
                  {section.heading}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-light dark:text-paper/70">
                  {section.body}
                </p>
              </section>
            ))}
          </div>

          <div className="mt-8 flex items-center gap-2.5 rounded-xl bg-teal-500/10 px-4 py-3 text-xs text-teal-700 dark:text-teal-200">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>
              Questions or reports? Contact us via the Contact section on the
              CartGalaxy home page.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LegalPolicy;
