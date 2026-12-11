import { MapPin, Phone, Mail } from "lucide-react";
import { Card } from "@/components/ui/card";

export function StoreInfo({ location, phone, email, embedded = false }) {
  const items = [
  { icon: MapPin, label: "Location", value: location || "Not provided" },
  { icon: Phone, label: "Phone", value: phone || "Not provided" },
  { icon: Mail, label: "Email", value: email || "Not provided" },
];

  const content = (
    <div className="flex flex-col">
      <div className={embedded ? "text-center lg:text-left" : "mx-auto max-w-xl text-center"}>
        <p className="text-sm font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-100">
          Get in Touch
        </p>
        <h2 className="mt-2 text-balance font-display text-2xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
          Store Information
        </h2>
      </div>

      <Card className={embedded ? "mt-5 w-full" : "mx-auto mt-10 w-full max-w-xl"}>
        <div className="grid divide-y divide-dashed divide-ink/10 dark:divide-paper/10">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="flex items-center gap-4 px-4 py-4 sm:px-7 sm:py-5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-100">
                  <Icon className="h-4.5 w-4.5" strokeWidth={2.1} />
                </span>
                <div className="min-w-0 text-left">
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink/45 dark:text-paper/45">
                    {item.label}
                  </p>
                  {item.label === "Phone" && phone ? (
                    <a
                      href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                      className="font-medium text-ink hover:text-teal-600 dark:text-paper dark:hover:text-teal-100 cursor-pointer"
                    >
                      {phone}
                    </a>
                  ) : item.label === "Email" && email ? (
                    <a
                      href={`mailto:${email.trim()}`}
                      className="break-all font-medium text-ink hover:text-teal-600 dark:text-paper dark:hover:text-teal-100 cursor-pointer"
                    >
                      {email}
                    </a>
                  ) : (
                    <p className="break-words font-medium text-ink dark:text-paper">
                      {item.value}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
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
