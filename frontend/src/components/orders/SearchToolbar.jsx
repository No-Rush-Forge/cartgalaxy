import { Search } from "lucide-react";
import { Card } from "@/components/ui/card";

const inputClass =
  "w-full rounded-xl border border-ink/10 bg-transparent px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/35 transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-paper/15 dark:text-paper dark:placeholder:text-paper/30";

export function SearchToolbar({
  searchValue,
  onSearchChange,
  onSearchSubmit,
  searchPlaceholder = "Search…",
  filters = [],
}) {
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSearchSubmit?.();
          }}
          className="relative min-w-[220px] flex-1"
        >
          <input
            type="search"
            maxLength={100}
            className={`${inputClass} pr-12`}
            placeholder={searchPlaceholder}
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          <button
            type="submit"
            aria-label="Search"
            className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg bg-teal-500 text-white shadow-sm transition hover:bg-teal-600"
          >
            <Search className="h-4 w-4" />
          </button>
        </form>

        {filters.map((filter) =>
          filter.type === "date" ? (
            <input
              key={filter.label}
              type="date"
              aria-label={filter.label}
              className={`${inputClass} w-full sm:w-auto`}
              value={filter.value}
              onChange={(e) => filter.onChange(e.target.value)}
            />
          ) : (
            <select
              key={filter.label}
              aria-label={filter.label}
              className={`${inputClass} w-full sm:w-auto`}
              value={filter.value}
              onChange={(e) => filter.onChange(e.target.value)}
            >
              {filter.options.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          )
        )}
      </div>
    </Card>
  );
}
