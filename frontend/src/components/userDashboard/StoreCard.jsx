import {
  Store,
  ExternalLink,
  Pencil,
  Package,
  ShoppingBag,
  Users,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { NavLink, useNavigate  } from "react-router-dom";

export function StoreCard({ store }) {
  const navigate = useNavigate();

  if (!store) {
    return (
      <Card className="flex flex-col items-center justify-center gap-5 px-6 py-16 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-teal-50 text-teal-500 dark:bg-teal-500/10 dark:text-teal-100">
          <Store className="h-9 w-9" strokeWidth={1.75} />
        </div>
        <div>
          <p className="font-display text-lg font-semibold text-ink dark:text-paper">
            You haven't created your first store.
          </p>
          <p className="mx-auto mt-1.5 max-w-xs text-sm text-ink-light dark:text-paper/60">
            Set up your storefront in minutes and start sharing it with
            customers.
          </p>
        </div>
        <Button
  size="lg"
  onClick={() => navigate("/store")}
>
  Create Store
</Button>
      </Card>
    );
  }

  const stats = [
    { icon: Package, label: "Products", value: store.productsCount },
    { icon: ShoppingBag, label: "Orders", value: store.ordersCount },
    { icon: Users, label: "Visitors", value: store.visitorsCount },
  ];

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-teal-500 font-display text-base font-semibold text-white sm:h-14 sm:w-14 sm:text-lg">
            {store.logoUrl ? (
              <img
                src={store.logoUrl}
                alt={`${store.name} logo`}
                className="h-full w-full object-cover"
              />
            ) : (
              store.logoInitials
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-semibold text-ink dark:text-paper">
              {store.name}
            </p>
            <p className="truncate font-mono text-xs text-ink-light dark:text-paper/55">
              {store.url}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-600 dark:bg-teal-500/10 dark:text-teal-100">
          <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
          {store.status}
        </span>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-dashed border-ink/10 px-2 py-3 text-center dark:border-paper/10 sm:px-4 sm:py-4"
            >
              <Icon
                className="mx-auto h-4.5 w-4.5 text-teal-500"
                strokeWidth={2}
              />
              <p className="mt-2 font-mono text-xl font-semibold text-ink dark:text-paper">
                {stat.value}
              </p>
              <p className="text-xs text-ink-light dark:text-paper/55">
                {stat.label}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        {store.isPublished ? (
  <NavLink
    className="w-full sm:flex-1"
    to={`/store/${encodeURIComponent(store.url)}`}
  >
    <Button className="w-full">
      <ExternalLink className="h-4 w-4" /> Open Store
    </Button>
  </NavLink>
) : (
  <Button className="w-full sm:flex-1" disabled>
    Store Not Published
  </Button>
)}

        <Button
  variant="outline"
  className="w-full sm:flex-1"
  onClick={() => navigate("/store")}
>
  <Pencil className="h-4 w-4" /> Edit Store
</Button>
      </div>
    </Card>
  );
}
