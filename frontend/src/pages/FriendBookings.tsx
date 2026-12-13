import { useEffect, useRef, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { ErrorAlert, PageHeader, RefreshIcon } from "../components/ui";
import { getFriendBookings } from "../features/friends/api";
import type { FriendBookingsResponse } from "../features/friends/types";

// A friend's bookings on the same ledger rows as ours: date chip,
// expanded time, court, account.

const MONTHS_SHORT = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
] as const;

export function FriendBookings() {
  const { friendId } = useParams<{ friendId: string }>();
  const location = useLocation();
  const initialFriend =
    (location.state as
      | { displayName?: string; username?: string }
      | undefined) ?? {};

  const [data, setData] = useState<FriendBookingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const refreshingRef = useRef(false);

  useEffect(() => {
    void loadData();
  }, [friendId]);

  async function loadData(silent = false) {
    if (!friendId) return;
    if (silent && refreshingRef.current) return;

    if (silent) {
      refreshingRef.current = true;
      setRefreshing(true);
    } else {
      setLoading(true);
      setError("");
    }

    try {
      setData(await getFriendBookings(friendId));
    } catch (e) {
      if (!silent) {
        setError(e instanceof Error ? e.message : "Erro ao carregar reservas");
      }
    } finally {
      if (silent) {
        refreshingRef.current = false;
        setRefreshing(false);
      } else {
        setLoading(false);
      }
    }
  }

  const formatTimeAgo = (isoString: string) => {
    if (!isoString) return "Nunca";
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return "Agora mesmo";
    if (diffMins < 60) return `${diffMins} min atrás`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h atrás`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d atrás`;
  };

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-5 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title={`Reservas de ${data?.friend.displayName ?? initialFriend.displayName ?? "…"}`}
        subtitle={
          `@${data?.friend.username ?? initialFriend.username ?? ""}` +
          (data?.lastSynced
            ? ` · Atualizado ${formatTimeAgo(data.lastSynced)}`
            : "")
        }
        actions={
          <button
            onClick={() => void loadData(true)}
            disabled={refreshing}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-ink/15 bg-cream text-ink/60 transition-[transform,background-color,color] duration-150 ease-snap hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-court/40 active:scale-[0.95] disabled:cursor-not-allowed disabled:opacity-40"
            title="Atualizar"
            type="button"
          >
            <RefreshIcon
              className={`h-4.5 w-4.5 ${refreshing ? "animate-spin" : ""}`}
            />
          </button>
        }
      />

      {data?.isStale && (
        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-ink/45">
          Os dados podem estar desatualizados.
        </p>
      )}

      {error && <ErrorAlert message={error} />}

      {loading ? (
        <div className="divide-y divide-ink/10 rounded-md border border-ink/10 bg-cream">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-4 px-4 py-4">
              <div className="campo-skeleton h-11 w-11 rounded-md" />
              <div className="flex-1 space-y-2">
                <div className="campo-skeleton h-3.5 w-1/4 rounded-sm" />
                <div className="campo-skeleton h-3 w-1/3 rounded-sm" />
              </div>
            </div>
          ))}
        </div>
      ) : !data || data.bookings.length === 0 ? (
        <p className="py-10 text-center font-mono text-[11px] uppercase tracking-[0.1em] text-ink/40">
          Sem reservas para mostrar
        </p>
      ) : (
        <div className="divide-y divide-ink/10 rounded-md border border-ink/10 bg-cream">
          {data.bookings.map((booking) => {
            const [dd, mm] = booking.date.split("-");

            return (
              <div
                key={`${booking.accountId}-${booking.date}-${booking.hora}`}
                className="flex items-center gap-4 px-4 py-3.5"
              >
                <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-md border border-ink/15 bg-field">
                  <span className="font-mono text-[13px] font-semibold leading-none">
                    {dd}
                  </span>
                  <span className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-ink/50">
                    {MONTHS_SHORT[(Number(mm) ?? 1) - 1]}
                  </span>
                </span>

                <span className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span className="text-[17px] font-bold leading-none tracking-tight [font-stretch:125%]">
                    {booking.time}
                  </span>
                  <span className="text-[13px] text-ink/60">
                    Campo {booking.courtId}
                  </span>
                </span>

                <span className="hidden shrink-0 text-right font-mono text-[11px] uppercase tracking-[0.08em] text-ink/50 sm:block">
                  {booking.accountDisplayName}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
