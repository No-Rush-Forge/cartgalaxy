import { Store, Package, Settings2 } from "lucide-react";

const TABS = [
  { key: "information", label: "Store Information", mobileLabel: "Store Info", icon: Store },
  { key: "products", label: "Products", icon: Package },
  { key: "settings", label: "Settings", icon: Settings2 },
];

export function StoreTabs({ activeTab, onTabChange }) {
  return (
    <div
      role="tablist"
      aria-label="Store Management Sections"
      className="grid w-full grid-cols-3 gap-2 rounded-2xl border border-ink/10 bg-ink/[0.03] p-1.5 backdrop-blur-sm dark:border-paper/10 dark:bg-paper/[0.04]"
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onTabChange(tab.key)}
            className={`flex min-w-0 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-xs font-semibold transition-all duration-200 sm:gap-2 sm:px-4 sm:text-sm ${
              isActive
                ? "bg-teal-500 text-white shadow-md shadow-teal-700/20"
                : "text-ink/65 hover:bg-white/70 hover:text-ink dark:text-paper/65 dark:hover:bg-paper/10 dark:hover:text-paper"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" strokeWidth={2.1} />
            {tab.mobileLabel ? (
              <>
                <span className="truncate sm:hidden">{tab.mobileLabel}</span>
                <span className="hidden truncate sm:inline">{tab.label}</span>
              </>
            ) : (
              <span className="truncate">{tab.label}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
