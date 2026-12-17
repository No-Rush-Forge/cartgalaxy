import { useState } from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { MobileNavbar } from "@/components/MobileNavbar";

export function AdminLayout({ title, subtitle, actions = null, children }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="min-h-screen bg-paper text-ink dark:bg-night dark:text-paper">
      <MobileNavbar onMenuClick={() => setMobileNavOpen(true)} subtitle="Admin Panel" />
      <div className="mx-auto flex max-w-[1400px]">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-ink/8 bg-paper/60 px-5 py-6 dark:border-paper/10 dark:bg-night/60 lg:flex">
          <AdminSidebar />
        </aside>

        <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
          <SheetContent>
            <AdminSidebar onNavigate={() => setMobileNavOpen(false)} />
          </SheetContent>
        </Sheet>

        <main className="min-w-0 flex-1 px-4 pb-8 pt-0 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="sticky top-[63px] z-20 -mx-4 border-b border-ink/8 bg-paper px-4 pb-4 pt-4 dark:border-paper/10 dark:bg-night sm:-mx-8 sm:px-8 sm:pt-6 lg:top-0 lg:-mx-10 lg:px-10">
              <div className="flex flex-wrap items-start justify-between gap-3 sm:items-center">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-100">
                    Admin Panel
                  </p>
                  <h1 className="mt-1 font-display text-xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
                    {title}
                  </h1>
                  {subtitle && (
                    <p className="mt-1 text-xs text-ink-light dark:text-paper/65 sm:text-sm">{subtitle}</p>
                  )}
                </div>
                {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
              </div>
            </div>

            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
