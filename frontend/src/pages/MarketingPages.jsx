import { useContext } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Layers,
  CreditCard,
  Info,
  MessageSquare,
  CheckCircle2,
  ShieldCheck,
  Zap,
  Store,
  ShoppingBag,
  GraduationCap,
  Home,
  Briefcase,
  XCircle,
  Sparkles,
} from "lucide-react";
import MarketingLayout from "@/components/MarketingLayout";
import Hero from "@/components/Hero";
import Features from "@/components/Features";
import HowItWorks from "@/components/HowItWorks";
import Pricing from "@/components/Pricing";
import About from "@/components/About";
import Contact from "@/components/Contact";
import { Button } from "@/components/ui/button";
import { AuthContext } from "@/context/AuthContext";
import { ScrollReveal } from "@/components/ui/ScrollReveal";

const EXPLORE_CARDS = [
  {
    title: "Features",
    description:
      "Online storefront, QR sharing, WhatsApp & dashboard orders, themes, and AI image safety.",
    to: "/features",
    icon: Layers,
  },
  {
    title: "Pricing",
    description:
      "Start free with zero payment gateway fees and upgrade only as your shop grows.",
    to: "/pricing",
    icon: CreditCard,
  },
  {
    title: "About Us",
    description:
      "Built by No Rush Forge to help neighbourhood shops go online in minutes.",
    to: "/about",
    icon: Info,
  },
  {
    title: "Contact",
    description:
      "Questions, feedback, or onboarding help? Reach out to our team anytime.",
    to: "/contact",
    icon: MessageSquare,
  },
];

const STORE_OWNER_FLOW = [
  "Sign up with OTP-verified email, pick your brand color & theme, and claim your 30-day free trial or stay Free Forever.",
  "Set up your store profile, logo, banner, opening hours, and an optional storefront announcement strip.",
  "Add categories and products (1 photo on Free Forever, up to 3 on Trial/Paid) with optional MRP % OFF pricing.",
  "Configure delivery charges, free-delivery thresholds, store pickup, and Cash, UPI, Bank Transfer, or COD.",
  "Publish in one click, share your custom link or QR code, and install CartGalaxy as a mobile web app.",
  "Manage orders (Pending → Confirmed → Delivered), export CSV reports, download PDF invoices, and monitor Store Analytics & Push Alerts on Paid plans.",
];

const CUSTOMER_FLOW = [
  "Open any store link, scan its QR code, or tap a shared product link that opens directly to that item.",
  "Browse categories, search products, view % OFF offers, and add available items to your cart.",
  "Sign in with email or mobile number and save delivery addresses for faster repeat checkouts.",
  "Choose Delivery or Store Pickup and pay via Cash, UPI, Bank Transfer, or Cash on Delivery (COD).",
  "Send order details straight to the store owner's WhatsApp and download your PDF invoice (on Trial/Paid stores).",
  "Track real-time order status updates anytime inside My Orders.",
];

const SOCIAL_STRUGGLES = [
  'Answering endless "Price please?" and "Is this available?" DMs all day',
  "Posting product photos in Instagram/WhatsApp statuses that disappear in 24 hours",
  "Losing track of customer addresses, items, and order details across messy chats",
  "Paying ₹15,000+ to web agencies or struggling with complex website builders",
  "Typing bills manually in Word or WhatsApp whenever a customer asks for an invoice",
  "Never knowing how many people clicked your link or which product gets the most interest",
  "Missing urgent orders because you couldn't check WhatsApp or DMs during busy hours",
  "Losing local buyers who want Store Pickup or Cash on Delivery instead of paying upfront",
];

const CARTGALAXY_WINS = [
  "One clean store link & QR code for your Instagram bio, WhatsApp status, and flyers",
  "Customers browse categories, prices, % OFF offers, and photos 24/7 without waiting",
  "Structured orders land in your Dashboard & WhatsApp with items, total, and saved address",
  "Start ₹0 forever (10 products) or upgrade from ₹99/month — zero auto-deduction",
  "One-click tax-free PDF invoices for customers & Excel-ready CSV exports for you",
  "Track live storefront visitors, conversion rate, and top-selling products in Analytics",
  "Instant browser & mobile Push Order Alerts notify you the moment an order arrives",
  "Offer Delivery or Store Pickup with Cash, UPI, Bank Transfer, or Cash on Delivery (COD)",
];

const SELLER_PERSONAS = [
  {
    icon: GraduationCap,
    tag: "Students & Creators",
    title: "Turn your campus or Instagram hustle into a real brand",
    description:
      "Selling thrifted outfits, handmade jewelry, art prints, or gadgets? Put one CartGalaxy link in your bio and look like an established store from day one — zero coding or hosting bills.",
  },
  {
    icon: Home,
    tag: "Homemakers & Home Chefs",
    title: "Take orders smoothly from home without drowning in chats",
    description:
      "Whether you make homemade snacks, cakes, sarees, or craft gifts, share your catalog on WhatsApp groups and let neighbours order neatly with pickup or delivery.",
  },
  {
    icon: Briefcase,
    tag: "Working Professionals",
    title: "Run your side business even while you're at work",
    description:
      "Stop missing sales because you couldn't reply to DMs during office hours. Your CartGalaxy storefront stays open 24/7 and organizes every order for your evening dispatch.",
  },
];

const FAQS = [
  {
    q: "Do I need a payment gateway or coding skills to start?",
    a: "No. CartGalaxy requires zero code and zero payment gateway setup. Customers pay via Cash, UPI, Bank Transfer, or Cash on Delivery (COD) directly with you.",
  },
  {
    q: "How do I receive orders from customers?",
    a: "Every placed order is saved immediately in your CartGalaxy Orders dashboard and can also be sent straight to your WhatsApp. Paid plans also get real-time browser/mobile Push Order Alerts.",
  },
  {
    q: "What is the difference between Free Forever, Free Trial, and Paid Plans?",
    a: "Free Forever gives you up to 10 products (1 image each) with WhatsApp orders, QR sharing, and custom themes forever. Your one-time 30-day Free Trial unlocks 50 products, 3 images/product, CSV export, and PDF invoices. Paid plans (from ₹99/mo) add Store Analytics, Live Visitors, and Push Order Alerts.",
  },
  {
    q: "Is there any auto-deduction when a plan expires?",
    a: "Never. We only accept manual one-time UPI payments when you choose to renew. If a plan expires, your store safely shifts to the 10-product Free Forever tier without losing your product data.",
  },
];

export function HomePage() {
  const { navigate } = useContext(AuthContext);

  return (
    <MarketingLayout>
      <Hero
        onGetStarted={() => navigate("/signup")}
        onLearnMore={() => navigate("/features")}
      />
      <HowItWorks />

      {/* Problem vs Solution: Social Media DMs -> Real Storefront */}
      <section className="border-t border-ink/8 py-14 dark:border-paper/10 md:py-20">
        <div className="container">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-200">
              Why Small Sellers Switch to CartGalaxy
            </p>
            <h2 className="mt-2 text-balance font-display text-2xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
              Stop selling only in DMs. Give your business a real storefront.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-light dark:text-paper/65 sm:text-base">
              You don&apos;t need ₹20,000 for a custom website. Turn your social media
              followers into effortless orders at pocket-friendly pricing.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <ScrollReveal direction="left">
            <div className="h-full rounded-2xl border border-ink/10 bg-ink/[0.02] p-6 transition-transform duration-300 hover:-translate-y-1 dark:border-paper/10 dark:bg-paper/[0.02] sm:p-8">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-600 dark:text-red-300">
                Without a Website
              </span>
              <h3 className="mt-3 font-display text-xl font-semibold text-ink dark:text-paper">
                The Social Media DM Struggle
              </h3>
              <ul className="mt-5 space-y-3">
                {SOCIAL_STRUGGLES.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-light dark:text-paper/70"
                  >
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500/80" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            </ScrollReveal>

            <ScrollReveal direction="right" delay={120}>
            <div className="h-full rounded-2xl border border-teal-500/30 bg-white/80 p-6 shadow-xl shadow-teal-900/10 transition-transform duration-300 hover:-translate-y-1 dark:border-teal-400/25 dark:bg-night-card/80 sm:p-8">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-500 px-3 py-1 text-xs font-semibold text-white">
                <Sparkles className="h-3.5 w-3.5" /> With CartGalaxy
              </span>
              <h3 className="mt-3 font-display text-xl font-semibold text-ink dark:text-paper">
                Your Own Store Link — At Minimal Cost
              </h3>
              <ul className="mt-5 space-y-3">
                {CARTGALAXY_WINS.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-ink dark:text-paper/85"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Complete End-to-End Platform Flow */}
      <section className="border-t border-ink/8 py-14 dark:border-paper/10 md:py-20">
        <div className="container">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-200">
              Complete CartGalaxy v1 Flow
            </p>
            <h2 className="mt-2 text-balance font-display text-2xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
              Built for store owners. Effortless for customers.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-light dark:text-paper/65 sm:text-base">
              Everything from setting up your storefront to receiving WhatsApp orders,
              downloading PDF invoices, and tracking live visitors.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <ScrollReveal direction="left">
            <div className="h-full rounded-2xl border border-ink/8 bg-white/70 p-6 transition-transform duration-300 hover:-translate-y-1 dark:border-paper/10 dark:bg-night-card/70 sm:p-8">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-200">
                  <Store className="h-5 w-5" />
                </span>
                <h3 className="font-display text-xl font-semibold text-ink dark:text-paper">
                  For Store Owners
                </h3>
              </div>
              <ul className="mt-5 space-y-3">
                {STORE_OWNER_FLOW.map((step) => (
                  <li
                    key={step}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-light dark:text-paper/70"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
            </ScrollReveal>

            <ScrollReveal direction="right" delay={120}>
            <div className="h-full rounded-2xl border border-ink/8 bg-white/70 p-6 transition-transform duration-300 hover:-translate-y-1 dark:border-paper/10 dark:bg-night-card/70 sm:p-8">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-200">
                  <ShoppingBag className="h-5 w-5" />
                </span>
                <h3 className="font-display text-xl font-semibold text-ink dark:text-paper">
                  For Customers
                </h3>
              </div>
              <ul className="mt-5 space-y-3">
                {CUSTOMER_FLOW.map((step) => (
                  <li
                    key={step}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-light dark:text-paper/70"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Who It's Built For: Students, Homemakers, Working Professionals */}
      <section className="border-t border-ink/8 bg-ink/[0.02] py-14 dark:border-paper/10 dark:bg-paper/[0.02] md:py-20">
        <div className="container">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-200">
              Built for Every Small Business Dream
            </p>
            <h2 className="mt-2 text-balance font-display text-2xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
              Whether it&apos;s your side hustle or full-time shop
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {SELLER_PERSONAS.map((persona, idx) => {
              const Icon = persona.icon;
              return (
                <ScrollReveal key={persona.tag} delay={idx * 100}>
                <div
                  className="flex h-full flex-col rounded-2xl border border-ink/8 bg-white/80 p-6 shadow-sm transition hover:-translate-y-1 hover:border-teal-500/40 hover:shadow-md dark:border-paper/10 dark:bg-night-card/80"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-200">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-[11px] font-semibold text-gold-700 dark:bg-gold-500/15 dark:text-gold-300">
                      {persona.tag}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-lg font-semibold text-ink dark:text-paper">
                    {persona.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-light dark:text-paper/65">
                    {persona.description}
                  </p>
                </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-t border-ink/8 py-14 dark:border-paper/10 md:py-20">
        <div className="container">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-200">
              Explore CartGalaxy
            </p>
            <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
              Everything you need to know
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {EXPLORE_CARDS.map((card, idx) => {
              const Icon = card.icon;
              return (
                <ScrollReveal key={card.to} delay={idx * 80}>
                <Link
                  to={card.to}
                  className="group flex h-full flex-col justify-between rounded-2xl border border-ink/8 bg-white/70 p-6 transition hover:-translate-y-1 hover:border-teal-500/40 hover:shadow-md dark:border-paper/10 dark:bg-night-card/70"
                >
                  <div>
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-200">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 font-display text-lg font-semibold text-ink dark:text-paper">
                      {card.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-light dark:text-paper/65">
                      {card.description}
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-600 transition group-hover:gap-2 dark:text-teal-300">
                    Explore {card.title} <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-t border-ink/8 bg-ink/[0.02] py-14 dark:border-paper/10 dark:bg-paper/[0.02] md:py-20">
        <div className="container">
          <div className="mx-auto flex max-w-3xl flex-col items-center rounded-3xl border border-ink/10 bg-white/80 p-8 text-center shadow-sm dark:border-paper/10 dark:bg-night-card/80 sm:p-12">
            <span className="inline-flex items-center gap-2 rounded-full bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-700 dark:text-teal-200">
              <Zap className="h-3.5 w-3.5" /> Free Forever up to 10 products · Paid plans from ₹99/mo
            </span>
            <h2 className="mt-4 font-display text-2xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
              Launch your online storefront today — zero risk, zero auto-deduction
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-light dark:text-paper/65">
              Start free with 10 products forever, claim your one-time 30-day
              free trial for 50 products, and share your store link on Instagram
              &amp; WhatsApp in under 5 minutes.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button onClick={() => navigate("/signup")}>
                Start Free Forever <ArrowRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" onClick={() => navigate("/pricing")}>
                View Simple Pricing
              </Button>
            </div>
          </div>
        </div>
      </section>
    </MarketingLayout>
  );
}

export function FeaturesPage() {
  const { navigate } = useContext(AuthContext);

  return (
    <MarketingLayout>
      <Features />

      <section className="border-t border-ink/8 py-16 dark:border-paper/10 md:py-24">
        <div className="container">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-200">
              Top to Bottom Workflow
            </p>
            <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
              Built for Store Owners and Customers
            </h2>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-2">
            <ScrollReveal direction="left">
            <div className="h-full rounded-2xl border border-ink/8 bg-white/70 p-6 transition-transform duration-300 hover:-translate-y-1 dark:border-paper/10 dark:bg-night-card/70 sm:p-8">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-200">
                  <Store className="h-5 w-5" />
                </span>
                <h3 className="font-display text-xl font-semibold text-ink dark:text-paper">
                  For Store Owners
                </h3>
              </div>
              <ul className="mt-5 space-y-3">
                {STORE_OWNER_FLOW.map((step) => (
                  <li
                    key={step}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-light dark:text-paper/70"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
            </ScrollReveal>

            <ScrollReveal direction="right" delay={120}>
            <div className="h-full rounded-2xl border border-ink/8 bg-white/70 p-6 transition-transform duration-300 hover:-translate-y-1 dark:border-paper/10 dark:bg-night-card/70 sm:p-8">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-200">
                  <ShoppingBag className="h-5 w-5" />
                </span>
                <h3 className="font-display text-xl font-semibold text-ink dark:text-paper">
                  For Customers
                </h3>
              </div>
              <ul className="mt-5 space-y-3">
                {CUSTOMER_FLOW.map((step) => (
                  <li
                    key={step}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-light dark:text-paper/70"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
            </ScrollReveal>
          </div>

          <div className="mt-10 text-center">
            <Button onClick={() => navigate("/signup")}>
              Create Your Store Now <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>

      <HowItWorks />

      {/* Problem vs Solution: Social Media DMs -> Real Storefront */}
      <section className="border-t border-ink/8 py-14 dark:border-paper/10 md:py-20">
        <div className="container">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-200">
              Why Small Sellers Switch to CartGalaxy
            </p>
            <h2 className="mt-2 text-balance font-display text-2xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
              Stop selling only in DMs. Give your business a real storefront.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-light dark:text-paper/65 sm:text-base">
              You don&apos;t need ₹20,000 for a custom website. Turn your social media
              followers into effortless orders at pocket-friendly pricing.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <ScrollReveal direction="left">
            <div className="h-full rounded-2xl border border-ink/10 bg-ink/[0.02] p-6 transition-transform duration-300 hover:-translate-y-1 dark:border-paper/10 dark:bg-paper/[0.02] sm:p-8">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-600 dark:text-red-300">
                Without a Website
              </span>
              <h3 className="mt-3 font-display text-xl font-semibold text-ink dark:text-paper">
                The Social Media DM Struggle
              </h3>
              <ul className="mt-5 space-y-3">
                {SOCIAL_STRUGGLES.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-light dark:text-paper/70"
                  >
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500/80" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            </ScrollReveal>

            <ScrollReveal direction="right" delay={120}>
            <div className="h-full rounded-2xl border border-teal-500/30 bg-white/80 p-6 shadow-xl shadow-teal-900/10 transition-transform duration-300 hover:-translate-y-1 dark:border-teal-400/25 dark:bg-night-card/80 sm:p-8">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-500 px-3 py-1 text-xs font-semibold text-white">
                <Sparkles className="h-3.5 w-3.5" /> With CartGalaxy
              </span>
              <h3 className="mt-3 font-display text-xl font-semibold text-ink dark:text-paper">
                Your Own Store Link — At Minimal Cost
              </h3>
              <ul className="mt-5 space-y-3">
                {CARTGALAXY_WINS.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-ink dark:text-paper/85"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Complete End-to-End Platform Flow */}
      <section className="border-t border-ink/8 py-14 dark:border-paper/10 md:py-20">
        <div className="container">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-200">
              Complete CartGalaxy v1 Flow
            </p>
            <h2 className="mt-2 text-balance font-display text-2xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
              Built for store owners. Effortless for customers.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-light dark:text-paper/65 sm:text-base">
              Everything from setting up your storefront to receiving WhatsApp orders,
              downloading PDF invoices, and tracking live visitors.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <ScrollReveal direction="left">
            <div className="h-full rounded-2xl border border-ink/8 bg-white/70 p-6 transition-transform duration-300 hover:-translate-y-1 dark:border-paper/10 dark:bg-night-card/70 sm:p-8">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-200">
                  <Store className="h-5 w-5" />
                </span>
                <h3 className="font-display text-xl font-semibold text-ink dark:text-paper">
                  For Store Owners
                </h3>
              </div>
              <ul className="mt-5 space-y-3">
                {STORE_OWNER_FLOW.map((step) => (
                  <li
                    key={step}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-light dark:text-paper/70"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
            </ScrollReveal>

            <ScrollReveal direction="right" delay={120}>
            <div className="h-full rounded-2xl border border-ink/8 bg-white/70 p-6 transition-transform duration-300 hover:-translate-y-1 dark:border-paper/10 dark:bg-night-card/70 sm:p-8">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-200">
                  <ShoppingBag className="h-5 w-5" />
                </span>
                <h3 className="font-display text-xl font-semibold text-ink dark:text-paper">
                  For Customers
                </h3>
              </div>
              <ul className="mt-5 space-y-3">
                {CUSTOMER_FLOW.map((step) => (
                  <li
                    key={step}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-light dark:text-paper/70"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Who It's Built For: Students, Homemakers, Working Professionals */}
      <section className="border-t border-ink/8 bg-ink/[0.02] py-14 dark:border-paper/10 dark:bg-paper/[0.02] md:py-20">
        <div className="container">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-200">
              Built for Every Small Business Dream
            </p>
            <h2 className="mt-2 text-balance font-display text-2xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
              Whether it&apos;s your side hustle or full-time shop
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {SELLER_PERSONAS.map((persona, idx) => {
              const Icon = persona.icon;
              return (
                <ScrollReveal key={persona.tag} delay={idx * 100}>
                <div
                  className="flex h-full flex-col rounded-2xl border border-ink/8 bg-white/80 p-6 shadow-sm transition hover:-translate-y-1 hover:border-teal-500/40 hover:shadow-md dark:border-paper/10 dark:bg-night-card/80"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-200">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-[11px] font-semibold text-gold-700 dark:bg-gold-500/15 dark:text-gold-300">
                      {persona.tag}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-lg font-semibold text-ink dark:text-paper">
                    {persona.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-light dark:text-paper/65">
                    {persona.description}
                  </p>
                </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>
    </MarketingLayout>
  );
}

export function PricingPage() {
  const { navigate } = useContext(AuthContext);

  return (
    <MarketingLayout>
      <Pricing onStartFree={() => navigate("/signup")} />
    </MarketingLayout>
  );
}

export function AboutPage() {
  const { navigate } = useContext(AuthContext);

  return (
    <MarketingLayout>
      <About />

      <section className="border-t border-ink/8 py-16 dark:border-paper/10 md:py-24">
        <div className="container">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-ink/8 bg-white/70 p-6 dark:border-paper/10 dark:bg-night-card/70">
              <Zap className="h-6 w-6 text-teal-600 dark:text-teal-300" />
              <h3 className="mt-4 font-display text-lg font-semibold text-ink dark:text-paper">
                Zero Complexity
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-light dark:text-paper/65">
                No coding, no complicated plugins, and no mandatory payment
                gateway paperwork. Go from sign-up to live storefront in minutes.
              </p>
            </div>

            <ScrollReveal delay={100}>
            <div className="h-full rounded-2xl border border-ink/8 bg-white/70 p-6 transition-transform duration-300 hover:-translate-y-1 dark:border-paper/10 dark:bg-night-card/70">
              <MessageSquare className="h-6 w-6 text-teal-600 dark:text-teal-300" />
              <h3 className="mt-4 font-display text-lg font-semibold text-ink dark:text-paper">
                Personal Commerce
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-light dark:text-paper/65">
                Orders land in your CartGalaxy dashboard and connect straight to
                WhatsApp so you keep the personal trust of your local shop.
              </p>
            </div>
            </ScrollReveal>

            <ScrollReveal delay={200}>
            <div className="h-full rounded-2xl border border-ink/8 bg-white/70 p-6 transition-transform duration-300 hover:-translate-y-1 dark:border-paper/10 dark:bg-night-card/70">
              <ShieldCheck className="h-6 w-6 text-teal-600 dark:text-teal-300" />
              <h3 className="mt-4 font-display text-lg font-semibold text-ink dark:text-paper">
                Safe & Trusted
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-light dark:text-paper/65">
                Built by No Rush Forge with verified email onboarding, image
                safety screening, and clear policies for every user.
              </p>
            </div>
            </ScrollReveal>
          </div>

          <div className="mt-10 text-center">
            <Button onClick={() => navigate("/signup")}>
              Start Selling with CartGalaxy <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>
    </MarketingLayout>
  );
}

export function ContactPage() {
  return (
    <MarketingLayout>
      <ScrollReveal>
        <Contact />
      </ScrollReveal>

      <section className="border-t border-ink/8 py-16 dark:border-paper/10 md:py-20">
        <div className="container max-w-4xl">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-200">
              Quick Answers
            </p>
            <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            {FAQS.map((item, idx) => (
              <ScrollReveal key={item.q} delay={idx * 80}>
                <div className="h-full rounded-2xl border border-ink/8 bg-white/70 p-6 transition-transform duration-300 hover:-translate-y-1 dark:border-paper/10 dark:bg-night-card/70">
                  <h3 className="font-display text-base font-semibold text-ink dark:text-paper">
                    {item.q}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-light dark:text-paper/65">
                    {item.a}
                  </p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>
    </MarketingLayout>
  );
}
