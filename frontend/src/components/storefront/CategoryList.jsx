import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function CategoryList({ categories, activeCategory, onSelect, id }) {
  const scrollRef = useRef(null);
  const buttonRefs = useRef({});
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [indicator, setIndicator] = useState({ left: 0, width: 0 });

  const updateScrollButtons = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  const updateIndicator = useCallback(() => {
    const activeBtn = buttonRefs.current[activeCategory];
    if (activeBtn) {
      setIndicator({
        left: activeBtn.offsetLeft,
        width: activeBtn.offsetWidth,
      });
    }
  }, [activeCategory]);

  useLayoutEffect(() => {
    updateIndicator();
  }, [updateIndicator, categories]);

  useEffect(() => {
    updateScrollButtons();
    const el = scrollRef.current;
    if (!el) return undefined;

    const handleResize = () => {
      updateScrollButtons();
      updateIndicator();
    };

    const ro = new ResizeObserver(handleResize);
    ro.observe(el);
    window.addEventListener("resize", handleResize);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", handleResize);
    };
  }, [categories, updateScrollButtons, updateIndicator]);

  const scrollByAmount = (direction) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * Math.max(200, el.clientWidth * 0.6),
      behavior: "smooth",
    });
  };

  const handleSelect = (category, event) => {
    const container = scrollRef.current;
    const button = event.currentTarget;
    if (button) {
      setIndicator({
        left: button.offsetLeft,
        width: button.offsetWidth,
      });
    }

    onSelect(category);

    if (!container || !button) return;

    const targetLeft =
      button.offsetLeft - container.clientWidth / 2 + button.clientWidth / 2;
    container.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: "smooth",
    });
  };

  return (
    <div id={id} className="relative py-2">
      {canScrollLeft && (
        <div className="pointer-events-none absolute inset-y-0 left-0 z-20 hidden items-center bg-gradient-to-r from-paper via-paper/90 to-transparent pr-6 dark:from-night dark:via-night/90 sm:flex">
          <button
            type="button"
            onClick={() => scrollByAmount(-1)}
            aria-label="Scroll categories left"
            className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full border border-ink/10 bg-paper text-ink/75 shadow-sm transition hover:bg-ink/5 dark:border-paper/15 dark:bg-night-card dark:text-paper/80 dark:hover:bg-paper/10"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>
      )}

      <div
        ref={scrollRef}
        onScroll={updateScrollButtons}
        role="tablist"
        aria-label="Product categories"
        className="relative flex gap-2 overflow-x-auto scroll-smooth hide-scrollbar py-1"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1 top-1 rounded-xl bg-teal-500 shadow-sm shadow-teal-700/20 transition-[transform,width] duration-150 ease-out"
          style={{
            width: `${indicator.width}px`,
            transform: `translateX(${indicator.left}px)`,
            opacity: indicator.width > 0 ? 1 : 0,
          }}
        />

        {["All", ...categories].map((category) => {
          const isActive = category === activeCategory;
          return (
            <button
              key={category}
              ref={(el) => {
                if (el) buttonRefs.current[category] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={(e) => handleSelect(category, e)}
              className={`relative z-10 shrink-0 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors duration-150 ${
                isActive
                  ? "border-transparent text-white"
                  : "border-ink/10 text-ink/65 hover:border-ink/20 hover:bg-ink/5 dark:border-paper/15 dark:text-paper/65 dark:hover:bg-paper/10"
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {canScrollRight && (
        <div className="pointer-events-none absolute inset-y-0 right-0 z-20 hidden items-center bg-gradient-to-l from-paper via-paper/90 to-transparent pl-6 dark:from-night dark:via-night/90 sm:flex">
          <button
            type="button"
            onClick={() => scrollByAmount(1)}
            aria-label="Scroll categories right"
            className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full border border-ink/10 bg-paper text-ink/75 shadow-sm transition hover:bg-ink/5 dark:border-paper/15 dark:bg-night-card dark:text-paper/80 dark:hover:bg-paper/10"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
