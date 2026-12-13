import { Link } from "react-router-dom";
import type { ActiveBooking } from "../../features/favorites/availability";
import type { AccountSummary } from "../../types";

// Account ledger rows: initial monogram, name + username, and a status
// mark — the optic dot when the account holds an active booking.

interface AccountsStripProps {
  accounts: AccountSummary[];
  bookings: ActiveBooking[];
  loading: boolean;
}

export function AccountsStrip({
  accounts,
  bookings,
  loading,
}: AccountsStripProps) {
  if (loading) {
    return (
      <div
        className="grid grid-cols-1 divide-ink/10 rounded-md border border-ink/10 bg-cream sm:grid-cols-2 sm:divide-x"
        aria-hidden="true"
      >
        {[1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3.5">
            <div className="campo-skeleton h-9 w-9 rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="campo-skeleton h-3.5 w-1/2 rounded-sm" />
              <div className="campo-skeleton h-3 w-1/3 rounded-sm" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 divide-ink/10 rounded-md border border-ink/10 bg-cream sm:grid-cols-2 sm:divide-x">
      {accounts.map((acc, i) => {
        const active = bookings.some((b) => b.accountId === acc.id);

        return (
          <Link
            key={acc.id}
            to="/accounts"
            className="entrance group flex items-center gap-3 px-4 py-3.5 transition-colors duration-150 ease-snap hover:bg-ink/[0.04]"
            style={{ animationDelay: `${Math.min(i, 6) * 40}ms` }}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-ink/15 bg-field font-mono text-[12px] font-semibold">
              {acc.displayName.charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold">
                {acc.displayName}
              </span>
              <span className="block truncate font-mono text-[11px] text-ink/50">
                {acc.username}
              </span>
            </span>
            <span
              className={`flex h-4 w-4 shrink-0 items-center justify-center ${
                active ? "" : "opacity-0"
              }`}
              title={active ? "Com reserva ativa" : undefined}
            >
              <span className="ball-dot" />
            </span>
          </Link>
        );
      })}
    </div>
  );
}
