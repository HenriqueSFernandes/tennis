import { Outlet, useLocation } from "react-router-dom";
import { BallMark } from "./ui/BallMark";
import { ThemeToggle } from "./ui/ThemeToggle";

// Shared shell for the auth pages (login/signup). It stays mounted across
// the route swap, so the brand column and panel never re-mount — only the
// form content is keyed by pathname and enters with a soft rise.

export function AuthShell() {
  const location = useLocation();

  return (
    <div className="relative flex min-h-dvh flex-col bg-paper text-ink">
      <ThemeToggle className="absolute right-6 top-6 sm:right-10" />

      <main className="mx-auto grid w-full max-w-6xl flex-1 lg:grid-cols-[1.1fr_1fr]">
        {/* Brand column */}
        <section className="flex flex-col justify-center px-6 py-14 sm:px-10 lg:py-0">
          <h1 className="entrance entrance-1 mt-5 text-[clamp(3rem,8vw,5.25rem)] font-black uppercase leading-[0.9] tracking-tight [font-stretch:125%]">
            Rio
            <br />
            Tinto
            <span className="ball-mark ml-1 inline-block h-[0.42em] w-[0.42em] translate-y-[-0.05em]">
              <BallMark className="h-full w-full" />
            </span>
          </h1>
        </section>

        {/* Form column — its content swaps between routes */}
        <section className="flex flex-col justify-center border-t border-ink/10 bg-cream px-6 py-14 sm:px-10 lg:border-t-0 lg:border-l">
          <div
            key={location.pathname}
            className="entrance mx-auto flex w-full max-w-sm flex-col"
          >
            <Outlet />
          </div>
        </section>
      </main>

      {/* Colophon */}
      <footer className="border-t border-ink/10">
        <div className="mx-auto w-full max-w-6xl px-6 py-3.5 text-center font-mono text-[11px] uppercase tracking-[0.14em] text-ink/40 sm:px-10">
          Ferramenta não oficial para os campos de ténis da freguesia de Rio
          Tinto
        </div>
      </footer>
    </div>
  );
}
