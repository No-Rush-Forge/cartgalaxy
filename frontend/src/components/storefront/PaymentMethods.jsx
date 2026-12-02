
import { Banknote, Smartphone, Landmark } from "lucide-react";
import { Card } from "@/components/ui/card";

const PAYMENT_OPTIONS = {
  cash: {
    label: "Cash",
    icon: Banknote,
  },
  upi: {
    label: "UPI",
    icon: Smartphone,
  },
  bankTransfer: {
    label: "Bank Transfer",
    icon: Landmark,
  },
  card: {
    label: "Credit / Debit Card",
    icon: Banknote,
  },
};

export function PaymentMethods({ paymentMethods }) {
  let methods = paymentMethods;

  if (typeof methods === "string") {
    try {
      methods = JSON.parse(methods);
    } catch {
      methods = [];
    }
  }

  if (!Array.isArray(methods)) {
    methods = [];
  }

  const acceptedMethods = methods
    .filter((method) => typeof method === "string")
    .map((method) => ({
      key: method,
      ...PAYMENT_OPTIONS[method],
    }))
    .filter((method) => method.label);

  return (
    <section className="py-14 md:py-16">
      <div className="container">
        <div className="mx-auto max-w-xl text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-100">
            Secure Transactions
          </p>

          <h2 className="mt-3 text-balance font-display text-2xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
            Accepted Payment Methods
          </h2>
        </div>

        <Card className="mx-auto mt-10 max-w-xl">
          {acceptedMethods.length > 0 ? (
            <div className="divide-y divide-dashed divide-ink/10 dark:divide-paper/10">
              {acceptedMethods.map((method) => {
                const Icon = method.icon;

                return (
                  <div
                    key={method.key}
                    className="flex items-center gap-4 px-7 py-5"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-100">
                      <Icon className="h-5 w-5" />
                    </span>

                    <span className="flex-1 font-semibold text-ink dark:text-paper">
                      {method.label}
                    </span>

                    <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700 dark:bg-green-500/10 dark:text-green-300">
                      Accepted
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="px-7 py-8 text-center text-sm text-ink/50 dark:text-paper/50">
              Payment methods have not been provided.
            </p>
          )}
        </Card>
      </div>
    </section>
  );
}
