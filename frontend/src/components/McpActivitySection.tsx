import { useMemo, useState } from "react";
import type { McpActivityEntry } from "../features/mcp/api";
import { useMcpActivity } from "../features/mcp/hooks/useMcpConnections";
import { SectionHeading } from "./ui/SectionHeading";

const TOOL_LABELS: Record<string, string> = {
  book_slot: "Reservar slot",
  cancel_booking: "Cancelar reserva",
  add_favorite: "Adicionar favorito",
  remove_favorite: "Remover favorito",
};

const DAY_NAMES = [
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
  "Domingo",
];

function stringArg(args: Record<string, unknown>, key: string): string | null {
  const value = args[key];
  return typeof value === "string" && value ? value : null;
}

function numberArg(args: Record<string, unknown>, key: string): number | null {
  const value = args[key];
  return typeof value === "number" ? value : null;
}

function summarizeArgs(entry: McpActivityEntry): string {
  const courtId = numberArg(entry.args, "courtId");
  const court = courtId !== null ? `Court ${courtId}` : null;
  const date = stringArg(entry.args, "date");
  const time = stringArg(entry.args, "time");

  if (entry.tool === "book_slot" || entry.tool === "cancel_booking") {
    return [court, date, time].filter(Boolean).join(" · ");
  }
  if (entry.tool === "add_favorite") {
    const dayIndex = numberArg(entry.args, "dayIndex");
    const day = dayIndex !== null ? (DAY_NAMES[dayIndex] ?? null) : null;
    return [court, day, time].filter(Boolean).join(" · ");
  }
  if (entry.tool === "remove_favorite") {
    return "Favorito removido";
  }
  return "";
}

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("pt-PT", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function McpActivitySection() {
  const { activity, isPending, error } = useMcpActivity(50);
  const [clientFilter, setClientFilter] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(10);

  const clients = useMemo(() => {
    const byId = new Map<string, string>();
    for (const entry of activity) {
      if (!byId.has(entry.clientId)) byId.set(entry.clientId, entry.clientName);
    }
    return [...byId.entries()].map(([clientId, name]) => ({ clientId, name }));
  }, [activity]);

  const filtered = clientFilter
    ? activity.filter((e) => e.clientId === clientFilter)
    : activity;
  const visible = filtered.slice(0, visibleCount);
  const hasMore = filtered.length > visible.length;

  const selectClient = (clientId: string | null) => {
    setClientFilter(clientId);
    setVisibleCount(10);
  };

  return (
    <section className="space-y-3">
      <SectionHeading>Atividade da IA</SectionHeading>

      <p className="text-[13px] leading-relaxed text-ink/60">
        Reservas, cancelamentos e favoritos feitos por assistentes na tua conta.
      </p>

      {clients.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => selectClient(null)}
            className={`rounded-sm border px-2 py-1 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors duration-150 ease-snap ${
              clientFilter === null
                ? "border-ink/40 bg-field text-ink"
                : "border-ink/15 text-ink/55 hover:border-ink/30 hover:text-ink"
            }`}
          >
            Todas
          </button>
          {clients.map((client) => (
            <button
              key={client.clientId}
              type="button"
              onClick={() => selectClient(client.clientId)}
              className={`rounded-sm border px-2 py-1 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors duration-150 ease-snap ${
                clientFilter === client.clientId
                  ? "border-ink/40 bg-field text-ink"
                  : "border-ink/15 text-ink/55 hover:border-ink/30 hover:text-ink"
              }`}
            >
              {client.name}
            </button>
          ))}
        </div>
      )}

      <div className="overflow-hidden rounded-md border border-ink/10 bg-cream">
        {isPending ? (
          <div className="space-y-3 px-4 py-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="campo-skeleton h-12 rounded-sm" />
            ))}
          </div>
        ) : error ? (
          <p className="px-4 py-6 text-center text-[13px] text-alert-text">
            {error}
          </p>
        ) : visible.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <p className="text-[13px] text-ink/50">Sem atividade registada</p>
            <p className="mx-auto mt-1 max-w-sm text-[12px] text-ink/45">
              Quando um assistente reservar ou cancelar por ti, aparece aqui.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-ink/10">
            {visible.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-3 px-4 py-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium">
                    {TOOL_LABELS[entry.tool] ?? entry.tool}
                    {summarizeArgs(entry) && (
                      <span className="font-normal text-ink/60">
                        {" "}
                        — {summarizeArgs(entry)}
                      </span>
                    )}
                  </p>
                  <p className="truncate font-mono text-[11px] text-ink/45">
                    {entry.clientName} · {formatDateTime(entry.createdAt)}
                  </p>
                  {!entry.success && entry.error && (
                    <p className="truncate text-[12px] text-alert-text">
                      {entry.error}
                    </p>
                  )}
                </div>
                <span
                  className={`shrink-0 font-mono text-[11px] uppercase tracking-[0.08em] ${
                    entry.success ? "text-court" : "text-alert-text"
                  }`}
                >
                  {entry.success ? "Feito" : "Falhou"}
                </span>
              </div>
            ))}
          </div>
        )}
        {hasMore && (
          <button
            type="button"
            onClick={() => setVisibleCount(filtered.length)}
            className="w-full border-t border-ink/10 px-4 py-3 text-center font-mono text-[11px] uppercase tracking-[0.08em] text-ink/50 transition-colors duration-150 ease-snap hover:text-ink"
          >
            Mostrar mais {filtered.length - visible.length}
          </button>
        )}
      </div>
    </section>
  );
}
