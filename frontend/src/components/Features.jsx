import {
  Store,
  PackagePlus,
  Smartphone,
  MessageCircle,
  BarChart3,
  Truck,
  Palette,
  ShieldCheck,
  FileDown,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";

const FEATURES = [
  {
    icon: Store,
    title: "Storefront, Announcement & QR",
    description:
      "Customize your logo, banner, opening hours, storefront announcement strip, custom URL, and downloadable QR code.",
  },
  {
    icon: PackagePlus,
    title: "Products, MRP Offers & Categories",
    description:
      "Organize by category, add MRP strike-through pricing (% OFF badge), upload up to 3 photos per item (1 on Free Forever), and toggle availability.",
  },
  {
    icon: Smartphone,
    title: "Mobile-First Store & Product Share",
    description:
      "Customers search, filter, and share individual product links with rich WhatsApp previews that open directly to that product.",
  },
  {
    icon: MessageCircle,
    title: "WhatsApp Orders & Push Alerts",
    description:
      "Receive structured orders on WhatsApp and your dashboard on every plan — plus instant mobile/desktop push alerts on Paid plans.",
  },
  {
    icon: BarChart3,
    title: "Store Analytics & Live Visitors",
    description:
      "Track live storefront visitors, daily views, mobile vs desktop traffic, conversion rate, and top-selling products (Paid plans).",
  },
  {
    icon: FileDown,
    title: "CSV Export & PDF Invoices",
    description:
      "Export Orders and Customers to Excel-ready CSV and let both you and your customers download tax-free PDF invoices (Trial & Paid).",
  },
  {
    icon: Truck,
    title: "Delivery, Pickup & Cash / UPI / COD",
    description:
      "Configure delivery charges, free-delivery thresholds, store pickup, and Cash, UPI, Bank Transfer, or Cash on Delivery.",
  },
  {
    icon: Palette,
    title: "Custom Brand Theme & Colors",
    description:
      "Pick your preferred brand accent color and light or dark mode across your merchant dashboard and storefront — included on all plans.",
  },
  {
    icon: ShieldCheck,
    title: "OTP Verification & Image Safety",
    description:
      "Email OTP verification protects registrations, while automated image optimization and safety checks keep every storefront clean.",
  },
];

const Features = () => {

  const {domainName} = useContext(AuthContext)

  return (
    <section id="features" className="py-20 md:py-28">
      <div className="container">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-100">
            Everything you need
          </p>
          <h2 className="mt-3 text-balance font-display text-3xl font-semibold tracking-tight text-ink dark:text-paper sm:text-4xl">
            Run your whole shop from one place
          </h2>
          <p className="mt-4 text-balance text-ink-light dark:text-paper/70">
            {domainName} replaces spreadsheets, screenshots, and scattered chats with one simple
            toolkit built for how small businesses actually sell.
          </p>
        </div>

        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature, i) => {
            const Icon = feature.icon;
            return (
              <Card
                key={feature.title}
                className="group animate-fade-up p-1 transition-all duration-300 hover:-translate-y-1.5 hover:border-teal-500/30 hover:shadow-xl hover:shadow-teal-900/10"
                style={{ animationDelay: `${i * 0.08}s` }}
              >
                <div className="p-6">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 transition-colors duration-300 group-hover:bg-teal-500 group-hover:text-white dark:bg-teal-500/10 dark:text-teal-100">
                    <Icon className="h-5 w-5" strokeWidth={2.1} />
                  </div>
                  <h3 className="mt-5 font-display text-lg font-semibold text-ink dark:text-paper">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-light dark:text-paper/65">
                    {feature.description}
                  </p>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}


export default Features