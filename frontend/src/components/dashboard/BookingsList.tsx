import { Link } from "react-router-dom";
import { isDateToday } from "../../core/utils";
import type { ActiveBooking } from "../../features/favorites/availability";

// Ledger rows for active bookings: a date chip, the time set large, the
// court and account in the meta voice. Hairlines between rows, no cards.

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

interface BookingsListProps {
  bookings: ActiveBooking[];
  loading: boolean;
  emptyState: React.ReactNode;
}

export function BookingsList({
  bookings,
  loading,
  emptyState,
}: BookingsListProps) {
  if (loading) return null;

  if (bookings.length === 0) return <>{emptyState}</>;

  return (
    <div className="divide-y divide-ink/10 rounded-md border border-ink/10 bg-cream">
      {bookings.map((b, i) => {
        const [dd, mm] = b.date.split("-");
        const today = isDateToday(b.date);

        return (
          <Link
            key={`${b.accountId}-${b.date}-${b.time}`}
            to="/schedule"
            className="group entrance flex items-center gap-4 px-4 py-3.5 transition-colors duration-150 ease-snap hover:bg-ink/[0.04]"
            style={{ animationDelay: `${Math.min(i, 6) * 40}ms` }}
          >
            {/* Date chip */}
            <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-md border border-ink/15 bg-field">
              <span className="font-mono text-[13px] font-semibold leading-none">
                {dd}
              </span>
              <span className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-ink/50">
                {MONTHS_SHORT[(Number(mm) ?? 1) - 1]}
              </span>
            </span>

            {/* Time + court */}
            <span className="flex min-w-0 flex-1 items-center gap-2.5">
              <span className="text-[17px] font-bold leading-none tracking-tight [font-stretch:125%]">
                {b.time}
              </span>
              {today && (
                <span className="flex items-center gap-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-court">
                    Hoje
                  </span>
                </span>
              )}
              <span className="text-[13px] text-ink/60">Campo {b.courtId}</span>
            </span>

            {/* Account */}
            <span className="hidden shrink-0 text-right font-mono text-[11px] uppercase tracking-[0.08em] text-ink/50 sm:block">
              {b.displayName || b.username}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
