
import { Truck, ShoppingBag } from "lucide-react";
import { Card } from "@/components/ui/card";

export function DeliveryPickup({
  deliveryEnabled,
  pickupEnabled,
  deliveryCharge,
  deliveryNotes,
  currency,
  embedded = false,
}) {
  const formatCharge = (amount) => {
    const value = Number(amount);

    if (!Number.isFinite(value)) return "Charge unavailable";

    if (value === 0) return "Free delivery";

    try {
      return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: currency || "INR",
        maximumFractionDigits: 2,
      }).format(value);
    } catch {
      return `${currency || "INR"} ${value.toFixed(2)}`;
    }
  };

  const options = [
    {
      icon: Truck,
      title: "Home Delivery",
      enabled: deliveryEnabled,
      description: deliveryEnabled
        ? formatCharge(deliveryCharge)
        : "Currently unavailable",
    },
    {
      icon: ShoppingBag,
      title: "Store Pickup",
      enabled: pickupEnabled,
      description: pickupEnabled
        ? "Collect your order from the store"
        : "Currently unavailable",
    },
  ];

  const content = (
    <div className="flex h-full flex-col">
      <div className={embedded ? "text-center lg:text-left" : "mx-auto max-w-xl text-center"}>
        <p className="text-sm font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-100">
          Shopping Options
        </p>

        <h2 className="mt-2 text-balance font-display text-2xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
          Delivery & Pickup
        </h2>
      </div>

      <Card className={embedded ? "mt-5 w-full flex-1" : "mx-auto mt-10 w-full max-w-xl"}>
        <div className="divide-y divide-dashed divide-ink/10 dark:divide-paper/10">
          {options.map((option) => {
            const Icon = option.icon;

            return (
              <div
                key={option.title}
                className="flex flex-wrap items-center gap-3 px-4 py-4 sm:flex-nowrap sm:gap-4 sm:px-7 sm:py-5"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-100">
                  <Icon className="h-5 w-5" />
                </span>

                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink dark:text-paper">
                    {option.title}
                  </p>

                  <p className="mt-1 text-sm text-ink/60 dark:text-paper/60">
                    {option.description}
                  </p>
                </div>

                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${option.enabled
                      ? "bg-green-100 text-green-700 dark:bg-green-500/10 dark:text-green-300"
                      : "bg-red-100 text-red-700 dark:bg-red-500/10 dark:text-red-300"
                    }`}
                >
                  {option.enabled ? "Available" : "Unavailable"}
                </span>
              </div>
            );
          })}
        </div>

        {deliveryEnabled && deliveryNotes && (
          <div className="border-t border-ink/10 bg-ink/[0.02] px-4 py-4 dark:border-paper/10 dark:bg-paper/[0.02] sm:px-7 sm:py-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink/45 dark:text-paper/45">
              Delivery Information
            </p>

            <p className="mt-2 break-words text-sm leading-relaxed text-ink dark:text-paper">
              {deliveryNotes}
            </p>
          </div>
        )}
      </Card>
    </div>
  );

  if (embedded) return content;

  return (
    <section className="py-14 md:py-16">
      <div className="container">{content}</div>
    </section>
  );
}
