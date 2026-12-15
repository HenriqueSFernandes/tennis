import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { API_BASE_URL } from "../lib/auth";

const SCOPE_LABELS: Record<string, string> = {
  openid: "Confirmar a tua identidade",
  profile: "Nome e imagem de perfil",
  email: "Endereço de email",
  offline_access: "Manter o acesso sem pedires login outra vez",
  "schedule:read": "Ver horários e disponibilidade dos campos",
  "bookings:read": "Ver as tuas reservas atuais",
  "favorites:read": "Ver os teus slots favoritos",
  "bookings:write": "Reservar e cancelar slots em teu nome",
  "favorites:write": "Adicionar e remover favoritos",
};

// The consent endpoint returns the OAuth client's registered redirect
// URI. Only navigate to https URLs, or http on loopback (where native
// MCP clients listen), never to arbitrary schemes or hosts over http.
function isSafeRedirectUri(uri: string): boolean {
  try {
    const url = new URL(uri);
    if (url.protocol === "https:") return true;
    return (
      url.protocol === "http:" &&
      (url.hostname === "localhost" ||
        url.hostname === "127.0.0.1" ||
        url.hostname === "::1")
    );
  } catch {
    return false;
  }
}

export function Consent() {
  const [params] = useSearchParams();
  const clientId = params.get("client_id") ?? "";
  const scopes = (params.get("scope") ?? "").split(" ").filter(Boolean);
  // 1.7 consent flow: pass the authorize query string back to the
  // consent endpoint, which validates its signed ba_* parameters.
  const oauthQuery = window.location.search.replace(/^\?/, "");
  const [error, setError] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  const respond = async (accept: boolean) => {
    setError("");
    setIsBusy(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/oauth2/consent`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accept, oauth_query: oauthQuery }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { redirect?: boolean; url?: string };
      if (!data.url || !isSafeRedirectUri(data.url))
        throw new Error("Invalid redirect URI");
      window.location.href = data.url;
    } catch {
      setError("Não foi possível concluir o pedido. Tenta outra vez.");
      setIsBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-cream rounded-2xl p-8 border border-ink/15">
        <h1 className="text-2xl font-bold text-ink mb-2">
          Ligar aplicação externa
        </h1>
        <p className="text-ink/60 text-sm mb-6">
          Uma aplicação (assistente de IA) pede para aceder à tua conta Rio
          Tinto em modo de leitura.
        </p>

        {clientId && (
          <p className="text-ink/45 text-xs font-mono mb-4 break-all">
            {clientId}
          </p>
        )}

        {scopes.length > 0 && (
          <div className="mb-6">
            <p className="text-sm font-medium text-ink mb-2">Vai poder:</p>
            <ul className="space-y-1.5">
              {scopes.map((scope) => (
                <li key={scope} className="text-sm text-ink/60">
                  {SCOPE_LABELS[scope] ?? scope}
                </li>
              ))}
            </ul>
          </div>
        )}

        {!clientId && (
          <p className="text-rose-400 text-sm mb-4">
            Pedido de consentimento inválido ou expirado. Volta à aplicação e
            tenta ligar outra vez.
          </p>
        )}

        {error && <p className="text-rose-400 text-sm mb-4">{error}</p>}

        <div className="flex gap-3">
          <button
            type="button"
            disabled={!clientId || isBusy}
            onClick={() => respond(true)}
            className="flex-1 bg-court hover:bg-court-deep disabled:bg-court/50 disabled:cursor-not-allowed text-cream font-semibold rounded-xl py-3 transition-all duration-200"
          >
            Permitir
          </button>
          <button
            type="button"
            disabled={!clientId || isBusy}
            onClick={() => respond(false)}
            className="flex-1 border border-ink/25 text-ink hover:bg-ink/5 disabled:cursor-not-allowed font-semibold rounded-xl py-3 transition-all duration-200"
          >
            Negar
          </button>
        </div>

        <p className="text-center text-ink/45 text-xs mt-6">
          Acesso apenas de leitura. Podes revogar quando quiseres.
        </p>
      </div>
    </div>
  );
}
