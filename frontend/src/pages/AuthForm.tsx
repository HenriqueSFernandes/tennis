import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { AlertIcon, EyeIcon, EyeOffIcon } from "../components/ui";
import { GoogleMark } from "../components/ui/GoogleMark";
import { API_BASE_URL } from "../lib/auth";

// When an MCP client sent the user here to sign in, the Better Auth MCP
// plugin redirects to /login with the original authorize query params.
// After signing in, send the browser back to the authorize endpoint so
// the OAuth flow can continue to consent.
function mcpAuthorizeRedirect(): string | null {
  const search = window.location.search;
  if (!new URLSearchParams(search).has("client_id")) return null;
  return `${API_BASE_URL}/api/auth/oauth2/authorize${search}`;
}

// One form for both auth routes. It never unmounts between /login and
// /signup: the shared fields (email, password, submit, Google) stay in
// place, and the signup-only fields expand/collapse via .field-collapse
// so the siblings ride the height change instead of jumping.

const FIELD =
  "h-11 w-full rounded-md border border-ink/15 bg-field px-3.5 text-[15px] text-ink outline-none transition-colors duration-150 ease-snap placeholder:text-ink/35 focus:border-court focus:ring-2 focus:ring-optic/70";
const LABEL =
  "mb-2 block font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink/60";

function mapError(raw: string, isSignup: boolean): string {
  if (/fetch/i.test(raw)) {
    return "Não foi possível falar com o servidor. Tenta outra vez.";
  }
  if (isSignup && /already exist/i.test(raw)) {
    return "Já existe uma conta com este email.";
  }
  return raw;
}

export function AuthForm() {
  const location = useLocation();
  const navigate = useNavigate();
  const { signIn, signUp, signInWithGoogle } = useAuth();
  const isSignup = location.pathname === "/signup";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Swapping modes clears any stale error.
  useEffect(() => {
    setError("");
  }, [isSignup]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (isSignup) {
      if (password !== confirmPassword) {
        setError("As palavras-passe não coincidem");
        return;
      }
      if (password.length < 8) {
        setError("A palavra-passe deve ter pelo menos 8 caracteres");
        return;
      }

      setIsLoading(true);
      const result = await signUp(email, password, name);
      if (result.error) {
        setError(mapError(result.error, isSignup));
        setIsLoading(false);
      } else {
        const redirect = mcpAuthorizeRedirect();
        if (redirect) {
          window.location.href = redirect;
        } else {
          navigate("/");
        }
      }
    } else {
      setIsLoading(true);
      const result = await signIn(email, password);
      if (result.error) {
        setError(mapError(result.error, isSignup));
        setIsLoading(false);
      } else {
        const redirect = mcpAuthorizeRedirect();
        if (redirect) {
          window.location.href = redirect;
        } else {
          navigate("/");
        }
      }
    }
  };

  const handleGoogle = async () => {
    setError("");
    await signInWithGoogle(mcpAuthorizeRedirect() ?? undefined);
  };

  const signupLabel = isLoading ? "A criar conta…" : "Criar conta";
  const loginLabel = isLoading ? "A entrar…" : "Entrar";

  return (
    <form onSubmit={handleSubmit} className="flex flex-col" noValidate>
      {/* Name (signup only — expands above the email) */}
      <div
        className={`field-collapse ${isSignup ? "open" : ""}`}
        aria-hidden={!isSignup}
      >
        <div className="field-collapse-inner">
          <div className="mt-6">
            <label htmlFor="name" className={LABEL}>
              Nome
            </label>
            <input
              id="name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="O teu nome"
              disabled={!isSignup}
              className={FIELD}
            />
          </div>
        </div>
      </div>

      {/* Email — shared, stays put */}
      <div className={isSignup ? "mt-5" : "mt-6"}>
        <label htmlFor="email" className={LABEL}>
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
          className={FIELD}
        />
      </div>

      {/* Password — shared, stays put */}
      <div className="mt-5">
        <label htmlFor="password" className={LABEL}>
          Palavra-passe
        </label>
        <div className="relative">
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete={isSignup ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mínimo 8 caracteres"
            required
            minLength={8}
            className={`${FIELD} pr-11`}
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

      {/* Confirm password (signup only) */}
      <div
        className={`field-collapse ${isSignup ? "open" : ""}`}
        aria-hidden={!isSignup}
      >
        <div className="field-collapse-inner">
          <div className="mt-5">
            <label htmlFor="confirm" className={LABEL}>
              Confirmar palavra-passe
            </label>
            <input
              id="confirm"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repete a palavra-passe"
              disabled={!isSignup}
              className={FIELD}
            />
          </div>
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

      {/* Submit — the label slides into position */}
      <button
        type="submit"
        disabled={isLoading}
        className="relative mt-7 flex h-11 w-full items-center justify-center gap-2.5 overflow-hidden rounded-md bg-court font-semibold text-[15px] text-cream transition-[transform,background-color] duration-150 ease-snap hover:bg-court-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-court/40 focus-visible:ring-offset-2 focus-visible:ring-offset-cream active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isLoading && (
          <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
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
        )}
        {/* Grid stack: both labels share one cell, so the box sizes to the
            wider label and neither ever wraps. */}
        <span className="grid h-5 place-items-center">
          <span
            aria-hidden={!isSignup}
            className={`col-start-1 row-start-1 whitespace-nowrap transition-[opacity,transform] duration-200 ease-snap ${
              isSignup
                ? "opacity-100"
                : "pointer-events-none translate-y-1 opacity-0"
            }`}
          >
            {signupLabel}
          </span>
          <span
            aria-hidden={isSignup}
            className={`col-start-1 row-start-1 whitespace-nowrap transition-[opacity,transform] duration-200 ease-snap ${
              !isSignup
                ? "opacity-100"
                : "pointer-events-none -translate-y-1 opacity-0"
            }`}
          >
            {loginLabel}
          </span>
        </span>
      </button>

      {/* Divider */}
      <div className="my-6 flex items-center gap-3">
        <span className="h-px flex-1 bg-ink/10" />
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink/50">
          ou
        </span>
        <span className="h-px flex-1 bg-ink/10" />
      </div>

      {/* Google — shared, stays put */}
      <button
        type="button"
        onClick={handleGoogle}
        disabled={isLoading}
        className="flex h-11 w-full items-center justify-center gap-2.5 rounded-md border border-ink/15 bg-field font-semibold text-[15px] text-ink transition-[transform,background-color] duration-150 ease-snap hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-court/40 focus-visible:ring-offset-2 focus-visible:ring-offset-cream active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
      >
        <GoogleMark className="h-5 w-5" />
        <span>Continuar com Google</span>
      </button>

      {/* Mode link — crossfades in place */}
      <p className="relative mt-8 h-5 text-center font-mono text-[12px] text-ink/60">
        <span
          aria-hidden={isSignup}
          className={`absolute inset-0 transition-[opacity,transform] duration-200 ease-snap ${
            !isSignup
              ? "opacity-100"
              : "pointer-events-none -translate-y-1 opacity-0"
          }`}
        >
          Ainda não tens conta?{" "}
          <Link
            to="/signup"
            className="font-medium text-court underline decoration-court/40 decoration-1 underline-offset-4 transition-colors duration-150 ease-snap hover:decoration-court"
          >
            Regista-te
          </Link>
        </span>
        <span
          aria-hidden={!isSignup}
          className={`absolute inset-0 transition-[opacity,transform] duration-200 ease-snap ${
            isSignup
              ? "opacity-100"
              : "pointer-events-none translate-y-1 opacity-0"
          }`}
        >
          Já tens conta?{" "}
          <Link
            to="/login"
            className="font-medium text-court underline decoration-court/40 decoration-1 underline-offset-4 transition-colors duration-150 ease-snap hover:decoration-court"
          >
            Entra aqui
          </Link>
        </span>
      </p>
    </form>
  );
}
