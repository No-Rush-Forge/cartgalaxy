
import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Minus,
  Plus,
  X,
  Package,
  ChevronLeft,
  ChevronRight,
  Share2,
} from "lucide-react";
import toast from "react-hot-toast";

import { Button } from "@/components/ui/button";
import { CATEGORY_ICONS } from "@/components/storefront/ProductCard";

export function ProductDetails({
  product,
  storeName = "",
  open,
  onOpenChange,
  onAddToCart,
}) {
  const [quantity, setQuantity] = useState(1);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const touchStartX = useRef(null);

  // Prepare all product images and put the primary image first.
  const productImages = Array.isArray(product?.images)
    ? [...product.images]
        .filter((image) =>
          typeof image === "string"
            ? image.trim() !== ""
            : image?.image_url || image?.url
        )
        .sort((a, b) => {
          const aPrimary =
            typeof a === "object" && a?.is_primary ? 1 : 0;
          const bPrimary =
            typeof b === "object" && b?.is_primary ? 1 : 0;

          if (aPrimary !== bPrimary) {
            return bPrimary - aPrimary;
          }

          const aOrder =
            typeof a === "object" ? Number(a?.display_order ?? 0) : 0;
          const bOrder =
            typeof b === "object" ? Number(b?.display_order ?? 0) : 0;

          return aOrder - bOrder;
        })
        .map((image) =>
          typeof image === "string"
            ? image
            : image.image_url || image.url
        )
    : [];

  const imageCount = productImages.length;

  // Reset quantity and gallery when opening another product.
  useEffect(() => {
    if (open) {
      setQuantity(1);
      setCurrentImageIndex(0);
    }
  }, [open, product]);

  if (!product) return null;

  const isAvailable = product.isAvailable !== false;
  const Icon = CATEGORY_ICONS[product.category] || Package;

  const discount = product.originalPrice
    ? Math.round(
        ((product.originalPrice - product.price) /
          product.originalPrice) *
          100
      )
    : null;

  // Infinite image navigation.
  const showNextImage = () => {
    if (imageCount <= 1) return;

    setCurrentImageIndex(
      (current) => (current + 1) % imageCount
    );
  };

  const showPreviousImage = () => {
    if (imageCount <= 1) return;

    setCurrentImageIndex(
      (current) => (current - 1 + imageCount) % imageCount
    );
  };

  // Touch swipe support.
  const handleTouchStart = (event) => {
    touchStartX.current = event.touches[0].clientX;
  };

  const handleTouchEnd = (event) => {
    if (touchStartX.current === null) return;

    const touchEndX = event.changedTouches[0].clientX;
    const difference = touchStartX.current - touchEndX;

    touchStartX.current = null;

    if (Math.abs(difference) < 40) return;

    if (difference > 0) {
      showNextImage();
    } else {
      showPreviousImage();
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0"
        />

        <Dialog.Content
          className="
            fixed left-1/2 top-1/2 z-50
            w-[92vw] max-w-lg
            max-h-[90vh] overflow-y-auto
            -translate-x-1/2 -translate-y-1/2
            rounded-3xl border border-ink/8
            bg-paper p-4 shadow-2xl sm:p-6
            data-[state=open]:animate-in
            data-[state=open]:fade-in-0
            data-[state=open]:zoom-in-95
            dark:border-paper/10 dark:bg-night-card
          "
        >
          <Dialog.Close
            className="
              absolute right-5 top-5 z-30
              rounded-full bg-paper p-2
              text-ink/60 shadow-md
              transition-colors hover:bg-ink/10
              dark:bg-night-card dark:text-paper/60
              dark:hover:bg-paper/10
            "
            aria-label="Close product details"
          >
            <X className="h-4 w-4" />
          </Dialog.Close>

          {/* Product Image Gallery */}
          <div
            className="
              relative z-0 flex h-56 sm:h-64
              items-center justify-center
              overflow-hidden rounded-2xl
              bg-teal-50 text-teal-400
              dark:bg-teal-500/10
              dark:text-teal-100/50
            "
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {imageCount > 0 ? (
              <>
                <img
                  key={productImages[currentImageIndex]}
                  src={productImages[currentImageIndex]}
                  alt={`${product.name} - Image ${currentImageIndex + 1}`}
                  className="h-full w-full select-none object-cover"
                  draggable={false}
                />

                {/* Previous Image */}
                {imageCount > 1 && (
                  <button
                    type="button"
                    onClick={showPreviousImage}
                    aria-label="Previous product image"
                    className="
                      absolute left-3 top-1/2 z-20
                      flex h-9 w-9 -translate-y-1/2
                      items-center justify-center
                      rounded-full bg-black/50
                      text-white shadow-lg
                      transition hover:bg-black/75
                    "
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                )}

                {/* Next Image */}
                {imageCount > 1 && (
                  <button
                    type="button"
                    onClick={showNextImage}
                    aria-label="Next product image"
                    className="
                      absolute right-3 top-1/2 z-20
                      flex h-9 w-9 -translate-y-1/2
                      items-center justify-center
                      rounded-full bg-black/50
                      text-white shadow-lg
                      transition hover:bg-black/75
                    "
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                )}

                {/* Image Counter */}
                <div
                  className="
                    absolute bottom-3 right-3 z-20
                    rounded-full bg-black/65
                    px-3 py-1 text-xs
                    font-semibold text-white
                  "
                >
                  {currentImageIndex + 1} / {imageCount}
                </div>
              </>
            ) : (
              <Icon className="h-14 w-14" strokeWidth={1.5} />
            )}

            {/* Discount Badge */}
            {discount && (
              <span
                className="
                  absolute left-4 top-4 z-20
                  rounded-full bg-gold-500
                  px-2.5 py-0.5 text-[11px]
                  font-semibold text-ink
                "
              >
                {discount}% OFF
              </span>
            )}
          </div>

          {/* Product Information */}
          <div className="mt-5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="
                  inline-block max-w-full truncate rounded-full bg-gold-100
                  px-2.5 py-0.5 text-[11px]
                  font-semibold text-gold-600
                  dark:bg-gold-500/10 dark:text-gold-400
                "
              >
                {product.category}
              </span>
              {!isAvailable && (
                <span className="inline-block rounded-full bg-red-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-red-600 dark:text-red-400">
                  Unavailable for Purchase
                </span>
              )}
            </div>

            <div className="mt-2 flex items-start justify-between gap-3">
              <Dialog.Title
                className="
                  min-w-0 break-words font-display text-xl
                  font-semibold text-ink
                  dark:text-paper
                "
              >
                {product.name}
              </Dialog.Title>

              <button
                type="button"
                aria-label="Share product"
                title="Share product"
                onClick={async () => {
                  const shareUrl = `${window.location.origin}${
                    window.location.pathname
                  }?product=${encodeURIComponent(product.id)}`;
                  const shareData = {
                    title: product.name,
                    text: `Check out ${product.name} for ₹${Number(
                      product.price || 0
                    ).toLocaleString("en-IN")}${
                      storeName ? ` at ${storeName}` : ""
                    }!`,
                    url: shareUrl,
                  };
                  try {
                    if (navigator.share) {
                      await navigator.share(shareData);
                    } else {
                      await navigator.clipboard.writeText(shareUrl);
                      toast.success("Product link copied!");
                    }
                  } catch (err) {
                    if (err?.name === "AbortError") return;
                    try {
                      await navigator.clipboard.writeText(shareUrl);
                      toast.success("Product link copied!");
                    } catch {
                      toast.error("Unable to share product link.");
                    }
                  }
                }}
                className="shrink-0 rounded-full border border-ink/10 p-2 text-ink/70 transition hover:bg-ink/5 hover:text-teal-600 dark:border-paper/15 dark:text-paper/70 dark:hover:bg-paper/10 dark:hover:text-teal-400"
              >
                <Share2 className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-2 flex items-baseline gap-2">
              <span
                className="
                  font-mono text-2xl font-semibold
                  text-ink dark:text-paper
                "
              >
                ₹{product.price.toLocaleString("en-IN")}
              </span>

              {product.originalPrice && (
                <span
                  className="
                    font-mono text-sm text-ink-light
                    line-through dark:text-paper/45
                  "
                >
                  ₹{product.originalPrice.toLocaleString("en-IN")}
                </span>
              )}
            </div>

            <p
              className="
                mt-3 break-words text-sm leading-relaxed
                text-ink-light dark:text-paper/65
              "
            >
              {product.description}
            </p>

            {/* Quantity */}
            <div className="mt-5 flex items-center gap-3">
              <span
                className="
                  text-xs font-semibold uppercase
                  tracking-wide text-ink/50
                  dark:text-paper/50
                "
              >
                Quantity
              </span>

              <div
                className="
                  flex items-center gap-1
                  rounded-xl border border-ink/10
                  dark:border-paper/15
                "
              >
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() =>
                    setQuantity((q) => Math.max(1, q - 1))
                  }
                  className="
                    flex h-9 w-9 items-center
                    justify-center text-ink/70
                    transition hover:bg-ink/5
                    dark:text-paper/70 dark:hover:bg-paper/10
                  "
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>

                <span
                  className="
                    w-8 text-center font-mono
                    text-sm text-ink dark:text-paper
                  "
                >
                  {quantity}
                </span>

                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="
                    flex h-9 w-9 items-center
                    justify-center text-ink/70
                    transition hover:bg-ink/5
                    dark:text-paper/70 dark:hover:bg-paper/10
                  "
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Add to Cart */}
            <Button
              className="mt-6 w-full disabled:cursor-not-allowed disabled:opacity-60"
              variant={isAvailable ? "default" : "outline"}
              disabled={!isAvailable}
              onClick={() => {
                onAddToCart(product, quantity);
                onOpenChange(false);
              }}
            >
              {isAvailable ? "Add to Cart" : "Currently Unavailable"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
