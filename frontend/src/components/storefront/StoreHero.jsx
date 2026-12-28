
import { Store } from "lucide-react";
import { Button } from "@/components/ui/button";

export function StoreHero({
  storeName,
  description,
  bannerImage,
  bannerTitle,
  bannerSubtitle,
  onShopClick,
}) {
  return (
    <section
      id="home"
      className="relative overflow-hidden bg-textured py-14 md:py-20"
      style={
        bannerImage
          ? {
              backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0.55)), url("${bannerImage}")`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }
          : {}
      }
    >
      <div className="container relative z-10">
        <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
          {!bannerImage && (
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-500 text-white">
              <Store className="h-6 w-6" strokeWidth={2} />
            </span>
          )}

          <h1
            className={`mt-5 w-full break-words text-balance font-display text-3xl font-semibold tracking-tight sm:text-4xl ${
              bannerImage
                ? "text-white"
                : "text-ink dark:text-paper"
            }`}
          >
            {bannerTitle || `Welcome to ${storeName}`}
          </h1>

          <p
            className={`mt-3 w-full max-w-md break-words text-balance ${
              bannerImage
                ? "text-white/90"
                : "text-ink-light dark:text-paper/70"
            }`}
          >
            {bannerSubtitle || description}
          </p>

          <Button size="lg" className="mt-7" onClick={onShopClick}>
            Shop Products
          </Button>
        </div>
      </div>
    </section>
  );
}
