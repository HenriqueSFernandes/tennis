import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { AlertIcon, EyeIcon, EyeOffIcon } from "../components/ui";
import { GoogleMark } from "../components/ui/GoogleMark";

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
    <form onSubmit={handleSubmit} className="flex flex-col" noValidate>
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
          className="h-11 w-full rounded-md border border-ink/15 bg-field px-3.5 text-[15px] text-ink outline-none transition-colors duration-150 ease-snap placeholder:text-ink/35 focus:border-court focus:ring-2 focus:ring-optic/70"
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
            className="h-11 w-full rounded-md border border-ink/15 bg-field pl-3.5 pr-11 text-[15px] text-ink outline-none transition-colors duration-150 ease-snap placeholder:text-ink/35 focus:border-court focus:ring-2 focus:ring-optic/70"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={
              showPassword ? "Esconder palavra-passe" : "Mostrar palavra-passe"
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
          className="error-reveal mt-5 flex items-start gap-2.5 rounded-md border border-alert-text/15 bg-alert-surface px-3.5 py-3"
        >
          <AlertIcon className="mt-px h-4 w-4 shrink-0 text-alert-text/70" />
          <p className="text-[13px] leading-snug text-alert-text">{error}</p>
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
        className="flex h-11 w-full items-center justify-center gap-2.5 rounded-md border border-ink/15 bg-field font-semibold text-[15px] text-ink transition-[transform,background-color] duration-150 ease-snap hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-court/40 focus-visible:ring-offset-2 focus-visible:ring-offset-cream active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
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
  );
}
