import { CheckIcon } from "./Icons";
import type { AccountSummary } from "../../types";

// Account chooser rows: monogram, name, username; the selected row wears
// the court border and the check.

interface AccountPickerProps {
  accounts: AccountSummary[];
  selectedId: string;
  onSelect: (id: string) => void;
}

export function AccountPicker({
  accounts,
  selectedId,
  onSelect,
}: AccountPickerProps) {
  return (
    <div className="max-h-48 space-y-2 overflow-y-auto">
      {accounts.map((acc) => {
        const selected = acc.id === selectedId;
        return (
          <button
            key={acc.id}
            type="button"
            onClick={() => onSelect(acc.id)}
            className={`flex w-full items-center gap-3 rounded-md border px-3 py-2.5 text-left transition-[background-color,border-color] duration-150 ease-snap active:scale-[0.99] ${
              selected
                ? "border-court/40 bg-court/10"
                : "border-ink/10 bg-field hover:border-ink/25"
            }`}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-ink/15 bg-cream font-mono text-[12px] font-semibold">
              {acc.displayName.charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-medium">
                {acc.displayName}
              </span>
              <span className="block truncate font-mono text-[11px] text-ink/50">
                {acc.username}
              </span>
            </span>
            {selected && <CheckIcon className="h-4 w-4 shrink-0 text-court" />}
          </button>
        );
      })}
    </div>
  );
}
