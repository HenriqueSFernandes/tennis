import { useState } from "react";
import { useMcpConnections } from "../features/mcp/hooks/useMcpConnections";
import { API_BASE_URL } from "../lib/auth";
import { SectionHeading } from "./ui/SectionHeading";

const SCOPE_LABELS: Record<string, string> = {
  openid: "Identidade",
  profile: "Perfil",
  email: "Email",
  offline_access: "Acesso contínuo",
  "schedule:read": "Ver horários",
  "bookings:read": "Ver reservas",
  "favorites:read": "Ver favoritos",
  "bookings:write": "Reservar/cancelar",
  "favorites:write": "Gerir favoritos",
};

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("pt-PT", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function McpConnectionsSection() {
  const { connections, isPending, error, revoke, revokingId } =
    useMcpConnections();
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const mcpUrl = `${API_BASE_URL}/mcp`;

  const copyCommand = async () => {
    try {
      await navigator.clipboard.writeText(
        `claude mcp add --transport http rio-tinto ${mcpUrl}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable (permissions); the command stays visible to copy manually.
    }
  };

  return (
    <section className="space-y-3">
      <SectionHeading>Ligações IA</SectionHeading>

      <p className="text-[13px] leading-relaxed text-ink/60">
        Aplicações (assistentes de IA) que autorizaste a ler — e, se concedeste,
        a reservar — na tua conta, via MCP.
      </p>

      <div className="rounded-md border border-ink/10 bg-cream px-4 py-3.5">
        <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink/45">
          Endereço do servidor MCP
        </p>
        <p className="mt-1 break-all font-mono text-[13px]">{mcpUrl}</p>
        <div className="mt-3 flex items-center justify-between gap-3">
          <code className="min-w-0 truncate font-mono text-[12px] text-ink/60">
            claude mcp add --transport http rio-tinto {mcpUrl}
          </code>
          <button
            type="button"
            onClick={copyCommand}
            className="shrink-0 font-mono text-[11px] uppercase tracking-[0.08em] text-ink/50 transition-colors duration-150 ease-snap hover:text-ink"
          >
            {copied ? "Copiado" : "Copiar"}
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-md border border-ink/10 bg-cream">
        {isPending ? (
          <div className="space-y-3 px-4 py-4">
            {[1, 2].map((i) => (
              <div key={i} className="campo-skeleton h-12 rounded-sm" />
            ))}
          </div>
        ) : error ? (
          <p className="px-4 py-6 text-center text-[13px] text-alert-text">
            {error}
          </p>
        ) : connections.length === 0 ? (
          <p className="px-4 py-8 text-center text-[13px] text-ink/50">
            Nenhuma aplicação ligada
          </p>
        ) : (
          <div className="divide-y divide-ink/10">
            {connections.map((connection) => (
              <div
                key={connection.clientId}
                className="flex items-center justify-between gap-3 px-4 py-3.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-ink/10 bg-field font-mono text-[12px] uppercase text-ink/50">
                    {connection.icon ? (
                      <img
                        src={connection.icon}
                        alt=""
                        className="h-5 w-5 rounded-sm"
                      />
                    ) : (
                      connection.name.slice(0, 1)
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium">
                      {connection.name}
                    </p>
                    <p className="truncate font-mono text-[11px] text-ink/45">
                      {connection.scopes
                        .map((s) => SCOPE_LABELS[s] ?? s)
                        .join(" · ")}
                    </p>
                    <p className="truncate font-mono text-[11px] text-ink/45">
                      Ligado {formatDateTime(connection.grantedAt)}
                      {connection.lastUsedAt
                        ? ` · Último uso ${formatDateTime(connection.lastUsedAt)}`
                        : ""}
                    </p>
                  </div>
                </div>
                {confirmingId === connection.clientId ? (
                  <span className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={revokingId === connection.clientId}
                      onClick={async () => {
                        await revoke(connection.clientId);
                        setConfirmingId(null);
                      }}
                      className="font-mono text-[11px] uppercase tracking-[0.08em] text-alert-text transition-colors duration-150 ease-snap hover:opacity-80 disabled:opacity-50"
                    >
                      {revokingId === connection.clientId
                        ? "A revogar…"
                        : "Confirmar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingId(null)}
                      className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink/50 transition-colors duration-150 ease-snap hover:text-ink"
                    >
                      Cancelar
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingId(connection.clientId)}
                    className="shrink-0 font-mono text-[11px] uppercase tracking-[0.08em] text-ink/50 transition-colors duration-150 ease-snap hover:text-alert-text"
                  >
                    Revogar
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
