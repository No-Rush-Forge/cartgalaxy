import { AlertTriangle, Minus, Plus, ShoppingCart, Trash2, Package, X } from "lucide-react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { CATEGORY_ICONS } from "@/components/storefront/ProductCard";

export function CartDrawer({
  open,
  onOpenChange,
  items,
  removedItems = [],
  onDismissRemoved,
  onIncrease,
  onDecrease,
  onRemove,
  onCheckout,
  pricing,
  currency = "INR",
  isOpen = true,
  updatingItemId = null,
}) {
  const hasUnavailableItems = items.some((item) => item.is_available === false);
    const subtotal = Number(pricing?.subtotal || 0);
  const finalDeliveryCharge = Number(pricing?.delivery_charge || 0);
  const total = Number(pricing?.total || 0);
  const threshold = Number(pricing?.free_delivery_threshold || 0);
  const isFreeDelivery = Boolean(pricing?.is_free_delivery);

const formatPrice = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <h2 className="font-display text-lg font-semibold text-ink dark:text-paper">Your Cart</h2>

        {removedItems.length > 0 && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Removed from your cart</p>
              <p className="mt-0.5 break-words leading-relaxed">
                No longer sold by this store:{" "}
                <strong>{removedItems.map((i) => i.name).join(", ")}</strong>
              </p>
            </div>
            {onDismissRemoved && (
              <button
                type="button"
                aria-label="Dismiss notice"
                onClick={onDismissRemoved}
                className="rounded p-0.5 text-amber-700 hover:bg-amber-500/15 dark:text-amber-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {items.length === 0 ? (
          <div className="mt-10 flex flex-1 flex-col items-center justify-center gap-3 text-center">
            <ShoppingCart className="h-8 w-8 text-ink/25 dark:text-paper/25" strokeWidth={1.5} />
            <p className="text-sm text-ink-light dark:text-paper/60">Your cart is empty.</p>
          </div>
        ) : (
          <div className="mt-6 flex-1 space-y-4 overflow-y-auto">
            {items.map((item) => {
              const Icon = CATEGORY_ICONS[item.category] || Package;
              const isUnavailable = item.is_available === false;
              return (
                <div
                  key={item.id}
                  className={`flex gap-3 border-b border-dashed border-ink/10 pb-4 dark:border-paper/10 ${
                    isUnavailable ? "opacity-75" : ""
                  }`}
                >
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-400 dark:bg-teal-500/10 dark:text-teal-100/50">
                    <Icon className="h-5 w-5" strokeWidth={1.5} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium text-ink dark:text-paper">{item.name}</p>
                      {isUnavailable && (
                        <span className="shrink-0 rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold text-red-600 dark:text-red-400">
                          Unavailable
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
  <p className="font-mono text-sm text-ink-light dark:text-paper/60">
    {formatPrice(Number(item.price || 0))} × {item.quantity}
  </p>

  <p className="font-mono text-sm font-semibold text-ink dark:text-paper">
    {isUnavailable ? "—" : formatPrice(Number(item.line_total || 0))}
  </p>
</div>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-1 rounded-lg border border-ink/10 dark:border-paper/15">
                        <button
                          type="button"
                          disabled={isUnavailable || updatingItemId === item.id}
                          aria-label={`Decrease ${item.name} quantity`}
                          onClick={() => onDecrease(item.id)}
                          className="flex h-7 w-7 items-center justify-center text-ink/70 transition hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-40 dark:text-paper/70 dark:hover:bg-paper/10"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-6 text-center font-mono text-xs text-ink dark:text-paper">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={isUnavailable || updatingItemId === item.id}
                          aria-label={`Increase ${item.name} quantity`}
                          onClick={() => onIncrease(item.id)}
                          className="flex h-7 w-7 items-center justify-center text-ink/70 transition hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-40 dark:text-paper/70 dark:hover:bg-paper/10"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        disabled={updatingItemId === item.id}
                        aria-label={`Remove ${item.name}`}
                        onClick={() => onRemove(item.id)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-ink/40 transition hover:bg-red-50 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-40 dark:text-paper/40 dark:hover:bg-red-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {items.length > 0 && (
          <div className="mt-4 space-y-4 border-t border-ink/10 pt-4 dark:border-paper/10">
  <div className="space-y-3 text-sm">
    <div className="flex justify-between text-ink-light dark:text-paper/60">
      <span>Products subtotal</span>
      <span className="font-mono">{formatPrice(subtotal)}</span>
    </div>

    <div className="flex justify-between text-ink-light dark:text-paper/60">
      <span>Delivery charge</span>
      <span className="font-mono">
        {isFreeDelivery ? (
          <span className="font-semibold text-green-600">FREE</span>
        ) : (
          formatPrice(finalDeliveryCharge)
        )}
      </span>
    </div>

    {isFreeDelivery && (
      <p className="text-xs font-medium text-green-600">
        Congratulations! Your order qualifies for free delivery.
      </p>
    )}

    {!isFreeDelivery &&
  pricing?.fulfillment === "delivery" &&
  threshold > 0 &&
  subtotal < threshold && (
      <p className="text-xs text-ink-light dark:text-paper/50">
        Add {formatPrice(threshold - subtotal)} more to get free delivery.
      </p>
    )}

    <div className="flex justify-between border-t border-ink/10 pt-3 text-base font-bold text-ink dark:border-paper/10 dark:text-paper">
      <span>Total</span>
      <span className="font-mono">
        {formatPrice(total)}
      </span>
    </div>
  </div>

  {!isOpen && (
    <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-300">
      This store is currently closed and not accepting orders.
    </p>
  )}

  {hasUnavailableItems && (
    <p className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300">
      Remove unavailable items to proceed to checkout.
    </p>
  )}

  <Button
    className="w-full disabled:cursor-not-allowed disabled:opacity-55"
    disabled={hasUnavailableItems || !isOpen}
    onClick={onCheckout}
  >
    Checkout
  </Button>
</div>
        )}
      </SheetContent>
    </Sheet>
  );
}