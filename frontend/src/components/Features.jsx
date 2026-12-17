import {
  Store,
  PackagePlus,
  Smartphone,
  MessageCircle,
  Users,
  Truck,
  Palette,
  ShieldCheck,
  MapPin,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";

const FEATURES = [
  {
    icon: Store,
    title: "Storefront & QR Sharing",
    description: "Customize your business profile, logo, banner, opening hours, custom store URL, and downloadable QR code.",
  },
  {
    icon: PackagePlus,
    title: "Products & Categories",
    description: "Organize products by category, upload up to 3 images per item, reorder primary photos, and toggle availability anytime.",
  },
  {
    icon: Smartphone,
    title: "Responsive Storefront",
    description: "Give customers a fast, mobile-ready shopping experience with live search, category filters, and a slide-out cart.",
  },
  {
    icon: MessageCircle,
    title: "WhatsApp & CartGalaxy Orders",
    description: "Every order is saved in your CartGalaxy dashboard and can be sent straight to your WhatsApp with full item details.",
  },
  {
    icon: Users,
    title: "Order & Customer Tracking",
    description: "Update order statuses from pending to delivered and view customer profiles, order history, and total spend.",
  },
  {
    icon: Truck,
    title: "Delivery, Pickup & Offline Pay",
    description: "Configure delivery charges, free-delivery thresholds, store pickup, and Cash, UPI, or Bank Transfer options.",
  },
  {
    icon: Palette,
    title: "Custom Brand Theme & Colors",
    description: "Pick your preferred accent color and light or dark mode — automatically applied across your dashboard and storefront.",
  },
  {
    icon: MapPin,
    title: "Customer Accounts & Saved Addresses",
    description: "Shoppers can sign up with email or mobile, save delivery addresses, and track every order in My Orders.",
  },
  {
    icon: ShieldCheck,
    title: "OTP Verification & Image Safety",
    description: "Email OTP verification protects registrations, while automated image optimization and safety checks keep every storefront clean.",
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