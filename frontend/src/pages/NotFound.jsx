import { useNavigate } from "react-router-dom";
import { ArrowLeft, Home, SearchX } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import cartGalaxyLogo from "@/assets/cartgalaxy-logo.jpg";

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen flex-col bg-textured text-ink dark:bg-night dark:text-paper">
      <header className="container flex h-16 items-center">
        <a
          href="/"
          className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-0.5 ring-1 ring-ink/10 dark:ring-paper/15">
            <img
              src={cartGalaxyLogo}
              alt="CartGalaxy logo"
              className="h-full w-full object-contain"
            />
          </span>
          CartGalaxy
        </a>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <Card className="w-full max-w-md p-6 text-center sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-300">
            <SearchX className="h-8 w-8" strokeWidth={1.75} />
          </div>

          <p className="mt-5 font-mono text-xs font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-300">
            Error 404
          </p>

          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink dark:text-paper sm:text-3xl">
            Page not found
          </h1>

          <p className="mt-2 text-sm leading-relaxed text-ink-light dark:text-paper/65">
            The page you&apos;re looking for doesn&apos;t exist or may have been moved.
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              className="w-full sm:flex-1"
              onClick={() => navigate(-1)}
            >
              <ArrowLeft className="h-4 w-4" />
              Go Back
            </Button>

            <Button
              type="button"
              className="w-full sm:flex-1"
              onClick={() => navigate("/")}
            >
              <Home className="h-4 w-4" />
              Go Home
            </Button>
          </div>
        </Card>
      </main>
    </div>
  );
}
