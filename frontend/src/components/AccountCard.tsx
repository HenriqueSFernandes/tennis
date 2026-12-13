import { CalendarIcon, SpinnerIcon, TrashIcon } from "./ui";
import { EditIcon } from "./ui/Icons";
import type { AccountSummary } from "../types";

// Account ledger row: monogram, name, @username + phone in the meta
// voice, created date, edit and remove actions on the right.

interface AccountCardProps {
  account: AccountSummary;
  onDelete: (id: string) => void;
  onEdit: (account: AccountSummary) => void;
  deleting: boolean;
}

export function AccountCard({
  account,
  onDelete,
  onEdit,
  deleting,
}: AccountCardProps) {
  const createdStr = new Date(account.createdAt).toLocaleDateString("pt-PT");

  return (
    <div className="group flex items-center gap-3 border-b border-ink/10 px-4 py-3.5 transition-colors duration-150 ease-snap last:border-b-0 hover:bg-ink/[0.04]">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ink/15 bg-field font-mono text-[13px] font-semibold">
        {account.displayName.charAt(0).toUpperCase()}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold">
          {account.displayName}
        </p>
        <p className="truncate font-mono text-[11px] uppercase tracking-[0.06em] text-ink/50">
          {account.username} · {account.phone}
        </p>
        <p className="mt-0.5 flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink/40">
          <CalendarIcon className="h-3 w-3" />
          Adicionado em {createdStr}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => onEdit(account)}
          className="rounded p-2 text-ink/45 transition-colors duration-150 ease-snap hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-court/40"
          title="Editar conta"
        >
          <EditIcon className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(account.id)}
          disabled={deleting}
          className="rounded p-2 text-ink/45 transition-colors duration-150 ease-snap hover:bg-alert-surface hover:text-alert-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-court/40 disabled:opacity-40"
          title="Remover conta"
        >
          {deleting ? (
            <SpinnerIcon className="h-4 w-4 animate-spin" />
          ) : (
            <TrashIcon className="h-4 w-4" />
          )}
        </button>
      </div>
    </div>
  );
}
