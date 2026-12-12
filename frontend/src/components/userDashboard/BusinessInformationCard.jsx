
import {
  Building2,
  MapPin,
  Phone,
  Mail,
  Briefcase,
} from "lucide-react";

import { Card } from "@/components/ui/card";

export function BusinessInformationCard({ store }) {
  const fields = [
    {
      label: "Business Name",
      value: store?.name,
      icon: Building2,
    },
    {
      label: "Business Category",
      value: store?.businessCategory,
      icon: Briefcase,
    },
    {
      label: "Business Email",
      value: store?.email,
      icon: Mail,
    },
    {
      label: "Business Phone",
      value: store?.phone,
      icon: Phone,
    },
    {
      label: "Business Address",
      value: store?.address,
      icon: MapPin,
    },
    {
      label: "City",
      value: store?.city,
      icon: MapPin,
    },
    {
      label: "State",
      value: store?.state,
      icon: MapPin,
    },
    {
      label: "Country",
      value: store?.country,
      icon: MapPin,
    },
    {
      label: "Postal Code",
      value: store?.postalCode,
      icon: MapPin,
    },
  ];

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-display text-lg font-semibold text-ink dark:text-paper">
            Business Information
          </h3>

          <p className="mt-1 text-sm text-ink-light dark:text-paper/60">
            Your registered store details
          </p>
        </div>

        <Building2 className="h-5 w-5 text-teal-600" />
      </div>

      {!store ? (
        <div className="mt-5 rounded-xl bg-ink/5 p-4 dark:bg-paper/5">
          <p className="text-sm text-ink-light dark:text-paper/60">
            You haven't created a store yet.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {fields.map((field) => {
            const Icon = field.icon;

            return (
              <div key={field.label} className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-ink-light dark:text-paper/50">
                  <Icon className="h-3.5 w-3.5" />
                  {field.label}
                </div>

                <p className="mt-1 break-words text-sm font-medium text-ink dark:text-paper">
                  {field.value || "Not provided"}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
