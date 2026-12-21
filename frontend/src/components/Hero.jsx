import { ArrowRight, Check, MessageCircle, Scissors } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";

const TICKET_LINES = [
  { name: "Handloom Cotton Saree", qty: 1, price: "₹1,899" },
  { name: "Brass Table Lamp", qty: 2, price: "₹1,240" },
  { name: "Clay Diffuser Set", qty: 1, price: "₹560" },
];

const Hero = ({ onGetStarted, onLearnMore }) => {
  const { domainName } = useContext(AuthContext);

  return (
    <section
      id="home"
      className="relative overflow-hidden bg-textured pb-20 pt-14 md:pb-28 md:pt-20"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute right-0 top-10 h-80 w-80 rounded-full bg-gold-400/15 blur-3xl sm:right-10 sm:h-96 sm:w-96"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-10 left-0 h-80 w-80 rounded-full bg-teal-500/12 blur-3xl sm:left-10 sm:h-96 sm:w-96"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-paper to-transparent dark:from-night"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-paper to-transparent dark:from-night"
      />

      <div className="container relative grid items-center gap-10 md:grid-cols-2 md:gap-12 lg:gap-16">
        {/* Left column — copy */}
        <div className="animate-fade-up">
          <span className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-white/60 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-teal-600 backdrop-blur-sm dark:border-paper/10 dark:bg-night-card/60 dark:text-teal-100">
            No code · No payment gateway · WhatsApp &amp; Dashboard orders
          </span>

          <h1 className="mt-6 text-balance font-display text-4xl font-semibold leading-[1.08] tracking-tight text-ink dark:text-paper sm:text-5xl lg:text-[3.4rem]">
            Build your business
            <span className="relative mx-2 inline-block whitespace-nowrap text-teal-500">
              website
              <svg
                className="absolute -bottom-2 left-0 w-full text-gold-500"
                viewBox="0 0 200 12"
                fill="none"
                preserveAspectRatio="none"
              >
                <path
                  d="M2 9C40 2 160 2 198 9"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            in minutes.
          </h1>

          <p className="mt-6 max-w-md text-balance text-lg leading-relaxed text-ink-light dark:text-paper/70">
            Skip expensive website agencies and messy DM orders. {domainName} gives
            students, homemakers, working professionals, and local shops a real
            online store in minutes — starting at <strong>₹0 forever</strong>.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-4 md:justify-start">
            <Button size="lg" onClick={onGetStarted} className="group">
              Start Free Forever
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Button>
            <Button size="lg" variant="outline" onClick={onLearnMore}>
              See How It Works
            </Button>
          </div>

          <div className="mt-10 flex items-center gap-6 text-sm text-ink-light dark:text-paper/60">
            <div className="flex -space-x-2">
              {["#0F6B5C", "#E8A93B", "#1C8D77", "#CE8F22"].map((c, i) => (
                <span
                  key={i}
                  className="h-8 w-8 rounded-full border-2 border-paper dark:border-night"
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <p>10 products free forever · Paid plans from ₹99/mo · No auto-deduction.</p>
          </div>
        </div>

        {/* Right column — signature order-ticket mockup */}
        <div className="relative mx-auto w-full max-w-sm animate-float-slow md:max-w-md">
          <div className="relative rounded-[28px] border border-ink/10 bg-white/85 p-3.5 shadow-2xl shadow-teal-900/10 backdrop-blur-sm dark:border-paper/10 dark:bg-night-card/85">
            <div className="flex items-center justify-between gap-3 rounded-[20px] bg-teal-500 px-5 py-3.5 shadow-md shadow-teal-500/20">
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-semibold text-white">
                  Meera&apos;s Home Store
                </p>
                <p className="truncate font-mono text-[11px] text-white/80">
                  ordered via {domainName}.link/meera
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                Live
              </span>
            </div>

            {/* printer slot */}
            <div className="mx-5 mt-2.5 h-2 rounded-full bg-ink/12 shadow-inner dark:bg-black/50" />

            {/* the ticket, "printing" out */}
            <div className="relative -mt-1 animate-print-out rounded-b-2xl border border-t-0 border-ink/8 bg-receipt p-5 pb-7 font-mono text-ink shadow-md">
              <div className="perforated-edge -mx-5 -mt-5 mb-4" />
              <div className="flex items-center justify-between text-xs uppercase tracking-widest text-ink/50">
                <span>New order · #0842</span>
                <span className="rounded bg-ink/5 px-1.5 py-0.5 text-[10px] font-semibold text-ink/60">
                  Paid · UPI
                </span>
              </div>
              <div className="mt-4 space-y-3">
                {TICKET_LINES.map((line, i) => (
                  <div
                    key={line.name}
                    className="flex items-start justify-between gap-3 border-b border-dashed border-ink/15 pb-3 text-sm animate-ticket-line"
                    style={{ animationDelay: `${0.4 + i * 0.25}s` }}
                  >
                    <span className="leading-tight">
                      {line.name}
                      <span className="block text-xs text-ink/50">
                        Qty {line.qty}
                      </span>
                    </span>
                    <span className="whitespace-nowrap font-semibold">
                      {line.price}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between text-sm font-semibold">
                <span>Total</span>
                <span>₹3,699</span>
              </div>

              <div
                className="mt-5 flex items-center justify-between gap-2 rounded-xl border border-teal-500/20 bg-teal-50 px-3 py-2.5 animate-ticket-line"
                style={{ animationDelay: "1.2s" }}
              >
                <span className="flex items-center gap-2 text-xs font-semibold text-teal-700">
                  <MessageCircle className="h-4 w-4 shrink-0" /> Sent to WhatsApp &amp; {domainName}
                </span>
                <Check className="h-4 w-4 shrink-0 text-teal-600" />
              </div>

              <div className="relative mt-5 flex items-center">
                <div className="w-full border-t border-dashed border-ink/20" />
                <span className="absolute right-1 flex h-6 w-6 items-center justify-center rounded-full bg-receipt text-ink/55">
                  <Scissors className="h-3.5 w-3.5" aria-hidden />
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
