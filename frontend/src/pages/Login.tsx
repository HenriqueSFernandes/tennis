import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";

// ── Brand marks ──────────────────────────────────────────────────────

function TennisBallMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="var(--color-optic)" />
      <path
        d="M2.2 9.4C6 10.4 8.6 13.4 9.2 21.6M21.8 14.6C18 13.6 15.4 10.6 14.8 2.4"
        stroke="var(--color-ink)"
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.75"
      />
    </svg>
  );
}

function GoogleMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function EyeIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
      />
    </svg>
  );
}

function EyeOffIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
      />
    </svg>
  );
}

function AlertIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  );
}

// ── Page ──────────────────────────────────────────────────────────────

const FEATURES = ["Contas", "Favoritos", "Agenda", "Amigos"] as const;

export function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { signIn, signInWithGoogle } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    const result = await signIn(email, password);

    if (result.error) {
      // Fetch/network failures come back as English "Fetch failed" — say it
      // in the page's voice instead of leaking transport noise.
      const message = /fetch/i.test(result.error)
        ? "Não foi possível falar com o servidor. Tenta outra vez."
        : result.error;
      setError(message);
      setIsLoading(false);
    } else {
      navigate("/");
    }
  };

  const handleGoogle = async () => {
    setError("");
    await signInWithGoogle();
  };

  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <main className="mx-auto grid w-full max-w-6xl flex-1 lg:grid-cols-[1.1fr_1fr]">
        {/* Brand column */}
        <section className="flex flex-col justify-center px-6 py-14 sm:px-10 lg:py-0">
          <h1 className="entrance entrance-1 mt-5 text-[clamp(3rem,8vw,5.25rem)] font-black uppercase leading-[0.9] tracking-tight [font-stretch:125%]">
            Rio
            <br />
            Tinto
            <span className="ball-mark ml-1 inline-block h-[0.42em] w-[0.42em] translate-y-[-0.05em]">
              <TennisBallMark className="h-full w-full" />
            </span>
          </h1>

          {/* Court-line strip: one hairline grid, like chalk lines */}
          {/*
          <ul className="entrance entrance-3 mt-10 grid grid-cols-2 gap-px border border-ink/10 bg-ink/10 sm:grid-cols-4">
            {FEATURES.map((feature) => (
              <li
                key={feature}
                className="bg-cream px-3.5 py-2.5 font-mono text-[11px] uppercase tracking-[0.1em] text-ink/60"
              >
                {feature}
              </li>
            ))}
          </ul>
          */}
        </section>

        {/* Form column */}
        <section className="flex flex-col justify-center border-t border-ink/10 bg-cream px-6 py-14 sm:px-10 lg:border-t-0 lg:border-l">
          <form
            onSubmit={handleSubmit}
            className="entrance entrance-2 mx-auto flex w-full max-w-sm flex-col"
            noValidate
          >
            {/* Email */}
            <div className="mt-6">
              <label
                htmlFor="email"
                className="mb-2 block font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink/60"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@email.com"
                required
                className="h-11 w-full rounded-md border border-ink/15 bg-white px-3.5 text-[15px] text-ink outline-none transition-colors duration-150 ease-snap placeholder:text-ink/35 focus:border-court focus:ring-2 focus:ring-optic/70"
              />
            </div>

            {/* Password */}
            <div className="mt-5">
              <label
                htmlFor="password"
                className="mb-2 block font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink/60"
              >
                Palavra-passe
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="h-11 w-full rounded-md border border-ink/15 bg-white pl-3.5 pr-11 text-[15px] text-ink outline-none transition-colors duration-150 ease-snap placeholder:text-ink/35 focus:border-court focus:ring-2 focus:ring-optic/70"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={
                    showPassword
                      ? "Esconder palavra-passe"
                      : "Mostrar palavra-passe"
                  }
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-ink/50 transition-colors duration-150 ease-snap hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-court/40"
                >
                  {showPassword ? (
                    <EyeOffIcon className="h-5 w-5" />
                  ) : (
                    <EyeIcon className="h-5 w-5" />
                  )}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div
                role="alert"
                className="error-reveal mt-5 flex items-start gap-2.5 rounded-md border border-red-900/15 bg-red-50 px-3.5 py-3"
              >
                <AlertIcon className="mt-px h-4 w-4 shrink-0 text-red-800/70" />
                <p className="text-[13px] leading-snug text-red-800">{error}</p>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={isLoading}
              className="mt-7 flex h-11 w-full items-center justify-center gap-2.5 rounded-md bg-court font-semibold text-[15px] text-cream transition-[transform,background-color] duration-150 ease-snap hover:bg-court-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-court/40 focus-visible:ring-offset-2 focus-visible:ring-offset-cream active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <svg
                    className="h-4 w-4 animate-spin"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  <span>A entrar…</span>
                </>
              ) : (
                <span>Entrar</span>
              )}
            </button>

            {/* Divider */}
            <div className="my-6 flex items-center gap-3">
              <span className="h-px flex-1 bg-ink/10" />
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink/50">
                ou
              </span>
              <span className="h-px flex-1 bg-ink/10" />
            </div>

            {/* Google */}
            <button
              type="button"
              onClick={handleGoogle}
              disabled={isLoading}
              className="flex h-11 w-full items-center justify-center gap-2.5 rounded-md border border-ink/15 bg-white font-semibold text-[15px] text-ink transition-[transform,background-color] duration-150 ease-snap hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-court/40 focus-visible:ring-offset-2 focus-visible:ring-offset-cream active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <GoogleMark className="h-5 w-5" />
              <span>Continuar com Google</span>
            </button>

            {/* Sign up */}
            <p className="mt-8 text-center font-mono text-[12px] text-ink/60">
              Ainda não tens conta?{" "}
              <Link
                to="/signup"
                className="font-medium text-court underline decoration-court/40 decoration-1 underline-offset-4 transition-colors duration-150 ease-snap hover:decoration-court"
              >
                Regista-te
              </Link>
            </p>
          </form>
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
