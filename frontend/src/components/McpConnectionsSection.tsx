import { useState } from "react";
import type { McpConnection } from "../features/mcp/api";
import { useMcpConnections } from "../features/mcp/hooks/useMcpConnections";
import { API_BASE_URL } from "../lib/auth";
import { DetailRow, Modal } from "./ui/Modal";
import { SectionHeading } from "./ui/SectionHeading";

const SCOPE_INFO: Record<string, { label: string; description: string }> = {
  openid: {
    label: "Identidade",
    description: "Confirmar que és tu.",
  },
  profile: {
    label: "Perfil",
    description: "Nome e imagem da tua conta.",
  },
  email: {
    label: "Email",
    description: "O teu endereço de email.",
  },
  offline_access: {
    label: "Acesso contínuo",
    description: "Manter a ligação sem pedires login outra vez.",
  },
  "schedule:read": {
    label: "Ver horários",
    description: "Consultar a grelha semanal e a disponibilidade dos campos.",
  },
  "bookings:read": {
    label: "Ver reservas",
    description: "Listar as tuas reservas atuais.",
  },
  "favorites:read": {
    label: "Ver favoritos",
    description: "Listar os teus slots favoritos.",
  },
  "bookings:write": {
    label: "Reservar/cancelar",
    description:
      "Reservar e cancelar slots em teu nome, sempre com a tua confirmação.",
  },
  "favorites:write": {
    label: "Gerir favoritos",
    description: "Adicionar e remover favoritos.",
  },
};

function scopeLabel(scope: string): string {
  return SCOPE_INFO[scope]?.label ?? scope;
}

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("pt-PT", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function ConnectionCard({
  connection,
  onSelect,
}: {
  connection: McpConnection;
  onSelect: () => void;
}) {
  const visibleScopes = connection.scopes.slice(0, 3);
  const extraScopes = connection.scopes.length - visibleScopes.length;

  return (
    <button
      type="button"
      onClick={onSelect}
      className="w-full rounded-md border border-ink/10 bg-cream p-4 text-left transition-colors duration-150 ease-snap hover:border-ink/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court"
    >
      <span className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-ink/10 bg-field font-mono text-[13px] uppercase text-ink/60">
          {connection.icon ? (
            <img src={connection.icon} alt="" className="h-5 w-5 rounded-sm" />
          ) : (
            connection.name.slice(0, 1)
          )}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[14px] font-medium">
            {connection.name}
          </span>
          <span className="block truncate font-mono text-[11px] text-ink/45">
            Ligado {formatDateTime(connection.grantedAt)}
            {connection.lastUsedAt
              ? ` · Último uso ${formatDateTime(connection.lastUsedAt)}`
              : ""}
          </span>
        </span>
      </span>
      <span className="mt-3 flex flex-wrap gap-1.5">
        {visibleScopes.map((scope) => (
          <span
            key={scope}
            className="rounded-sm border border-ink/10 bg-field px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-ink/60"
          >
            {scopeLabel(scope)}
          </span>
        ))}
        {extraScopes > 0 && (
          <span className="rounded-sm border border-ink/10 bg-field px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-ink/60">
            +{extraScopes}
          </span>
        )}
      </span>
    </button>
  );
}

export function McpConnectionsSection() {
  const { connections, isPending, error, revoke, revokingId } =
    useMcpConnections();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [copied, setCopied] = useState(false);
  const mcpUrl = `${API_BASE_URL}/mcp`;

  const selected = connections.find((c) => c.clientId === selectedId) ?? null;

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

  const closeModal = () => {
    setSelectedId(null);
    setConfirming(false);
  };

  return (
    <section className="space-y-3">
      <SectionHeading>Ligações IA</SectionHeading>

      <p className="text-[13px] leading-relaxed text-ink/60">
        Aplicações (assistentes de IA) que autorizaste a ler — e, se concedeste,
        a reservar — na tua conta, via MCP. Toca numa ligação para veres as
        permissões.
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

      {isPending ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {[1, 2].map((i) => (
            <div key={i} className="campo-skeleton h-[104px] rounded-md" />
          ))}
        </div>
      ) : error ? (
        <p className="rounded-md border border-ink/10 bg-cream px-4 py-6 text-center text-[13px] text-alert-text">
          {error}
        </p>
      ) : connections.length === 0 ? (
        <p className="rounded-md border border-ink/10 bg-cream px-4 py-8 text-center text-[13px] text-ink/50">
          Nenhuma aplicação ligada
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {connections.map((connection) => (
            <ConnectionCard
              key={connection.clientId}
              connection={connection}
              onSelect={() => {
                setConfirming(false);
                setSelectedId(connection.clientId);
              }}
            />
          ))}
        </div>
      )}

      {selected && (
        <Modal
          title={selected.name}
          onClose={closeModal}
          locked={revokingId === selected.clientId}
        >
          <div>
            <DetailRow
              label="Ligado"
              value={formatDateTime(selected.grantedAt)}
            />
            <DetailRow
              label="Último uso"
              value={
                selected.lastUsedAt ? formatDateTime(selected.lastUsedAt) : "—"
              }
            />
            <DetailRow
              label="Token válido até"
              value={
                selected.accessTokenExpiresAt
                  ? formatDateTime(selected.accessTokenExpiresAt)
                  : "—"
              }
            />
          </div>

          <div>
            <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.1em] text-ink/50">
              Permissões
            </p>
            <div className="divide-y divide-ink/10 rounded-md border border-ink/10 bg-field px-4">
              {selected.scopes.map((scope) => (
                <div key={scope} className="py-3">
                  <p className="text-[13px] font-medium">{scopeLabel(scope)}</p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-ink/60">
                    {SCOPE_INFO[scope]?.description ??
                      "Acesso concedido a esta aplicação."}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-ink/40">
                    {scope}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <p className="break-all font-mono text-[11px] text-ink/40">
            {selected.clientId}
          </p>

          {confirming ? (
            <div className="flex gap-3">
              <button
                type="button"
                disabled={revokingId === selected.clientId}
                onClick={async () => {
                  await revoke(selected.clientId);
                  closeModal();
                }}
                className="flex-1 rounded-md border border-alert-text/40 bg-alert-surface px-4 py-2.5 text-[13px] font-medium text-alert-text transition-colors duration-150 ease-snap hover:opacity-80 disabled:opacity-50"
              >
                {revokingId === selected.clientId
                  ? "A revogar…"
                  : "Confirmar revogação"}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="flex-1 rounded-md border border-ink/25 px-4 py-2.5 text-[13px] font-medium transition-colors duration-150 ease-snap hover:bg-ink/5"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="w-full rounded-md border border-alert-text/30 px-4 py-2.5 text-[13px] font-medium text-alert-text transition-colors duration-150 ease-snap hover:bg-alert-surface"
            >
              Revogar ligação
            </button>
          )}
        </Modal>
      )}
    </section>
  );
}
