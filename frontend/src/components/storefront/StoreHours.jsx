
import { Clock } from "lucide-react";
import { Card } from "@/components/ui/card";

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

function formatTime(time) {
  if (!time) return "";

  const [hours, minutes] = time.split(":");
  const date = new Date();
  date.setHours(Number(hours), Number(minutes), 0, 0);

  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export function StoreHours({ isOpen, openingHours, embedded = false }) {
  let hours = openingHours;

  // Support both JSON objects and JSON strings.
  if (typeof hours === "string") {
    try {
      hours = JSON.parse(hours);
    } catch {
      hours = null;
    }
  }

  const hasHours =
    hours && typeof hours === "object" && !Array.isArray(hours);

  const content = (
    <div className="flex flex-col">
      <div className={embedded ? "text-center lg:text-left" : "mx-auto max-w-xl text-center"}>
        <p className="text-sm font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-100">
          Visit Us
        </p>

        <h2 className="mt-2 text-balance font-display text-2xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
          Opening Hours
        </h2>
      </div>

      <Card className={embedded ? "mt-5 w-full" : "mx-auto mt-10 w-full max-w-xl"}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 px-4 py-4 dark:border-paper/10 sm:px-7 sm:py-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-100">
              <Clock className="h-5 w-5" />
            </span>

            <span className="font-semibold text-ink dark:text-paper">
              Store Availability
            </span>
          </div>

          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${isOpen
                ? "bg-green-100 text-green-700 dark:bg-green-500/10 dark:text-green-300"
                : "bg-red-100 text-red-700 dark:bg-red-500/10 dark:text-red-300"
              }`}
          >
            {isOpen ? "Accepting Orders" : "Not Accepting Orders"}
          </span>
        </div>

        <div className="divide-y divide-dashed divide-ink/10 px-4 dark:divide-paper/10 sm:px-7">
          {hasHours ? (
            DAYS.map((day) => {
              const schedule = hours[day];

              const isClosed = !schedule || schedule.closed;

              return (
                <div
                  key={day}
                  className="flex items-center justify-between gap-4 py-4"
                >
                  <span className="font-medium text-ink dark:text-paper">
                    {day}
                  </span>

                  {isClosed ? (
                    <span className="text-sm font-semibold text-red-500">
                      Closed
                    </span>
                  ) : (
                    <span className="text-right text-sm font-medium text-ink/70 dark:text-paper/70">
                      {formatTime(schedule.open)} –{" "}
                      {formatTime(schedule.close)}
                    </span>
                  )}
                </div>
              );
            })
          ) : (
            <p className="py-6 text-center text-sm text-ink/50 dark:text-paper/50">
              Opening hours have not been provided.
            </p>
          )}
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
