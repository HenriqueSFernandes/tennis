import { useState } from "react";
import { DAY_NAMES } from "../core/utils";
import type { AccountSummary, ScheduleSlot } from "../types";
import { AlertIcon, CheckIcon, SpinnerIcon, StarIcon, XIcon } from "./ui";
import { AccountPicker } from "./ui/AccountPicker";
import { DetailRow, Modal } from "./ui/Modal";

// Booking + cancel dialogs on the Modal chassis: hairline detail rows,
// the account picker, court-green confirm — alert-red for cancel.

const confirmButton =
  "flex flex-1 items-center justify-center gap-2 rounded-md bg-court py-2.5 text-[14px] font-semibold text-cream transition-[transform,background-color] duration-150 ease-snap hover:bg-court-deep active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60";
const ghostButton =
  "flex-1 rounded-md border border-ink/15 bg-field py-2.5 text-[14px] font-medium transition-[transform,background-color] duration-150 ease-snap hover:bg-cream active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60";

function ErrorNote({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="error-reveal flex items-start gap-2.5 rounded-md border border-alert-text/15 bg-alert-surface px-3.5 py-3"
    >
      <AlertIcon className="mt-px h-4 w-4 shrink-0 text-alert-text/70" />
      <p className="text-[13px] leading-snug text-alert-text">{message}</p>
    </div>
  );
}

interface BookingModalProps {
  slot: ScheduleSlot;
  courtName: string;
  accounts: AccountSummary[];
  preselectedAccountId?: string;
  onConfirm: (accountId: string) => Promise<void>;
  onCancel: () => void;
}

export function BookingModal({
  slot,
  courtName,
  accounts,
  preselectedAccountId,
  onConfirm,
  onCancel,
}: BookingModalProps) {
  const [selectedAccount, setSelectedAccount] = useState(
    preselectedAccountId ?? accounts[0]?.id ?? "",
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleConfirm() {
    if (!selectedAccount) return;
    setError("");
    setLoading(true);
    try {
      await onConfirm(selectedAccount);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao reservar");
      setLoading(false);
    }
  }

  const [dd, mm] = slot.date.split("-");

  return (
    <Modal title="Reservar campo" onClose={onCancel} locked={loading}>
      <div className="rounded-md border border-ink/10 bg-field px-4 py-1">
        <DetailRow label="Campo" value={courtName} />
        <DetailRow label="Dia" value={DAY_NAMES[slot.dayIndex]} />
        <DetailRow label="Data" value={`${dd}/${mm}`} />
        <DetailRow
          label="Hora"
          value={
            <span className="text-[15px] font-bold tracking-tight [font-stretch:125%]">
              {slot.time}
            </span>
          }
        />
      </div>

      {accounts.length > 1 && (
        <div className="space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink/55">
            Reservar com a conta
          </p>
          <AccountPicker
            accounts={accounts}
            selectedId={selectedAccount}
            onSelect={setSelectedAccount}
          />
        </div>
      )}

      {accounts.length === 1 && (
        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-ink/50">
          A reservar com {accounts[0]?.displayName}
        </p>
      )}

      {error && <ErrorNote message={error} />}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          className={ghostButton}
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={loading || !selectedAccount}
          className={confirmButton}
        >
          {loading ? (
            <>
              <SpinnerIcon className="h-4 w-4 animate-spin" />A reservar…
            </>
          ) : (
            <>
              <CheckIcon className="h-4 w-4" />
              Confirmar
            </>
          )}
        </button>
      </div>
    </Modal>
  );
}

// ── Cancel ───────────────────────────────────────────────────────────

interface CancelModalProps {
  slot: ScheduleSlot;
  courtName: string;
  accountName: string;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
  onFavorite?: () => void;
}

export function CancelModal({
  slot,
  courtName,
  accountName,
  onConfirm,
  onCancel,
  onFavorite,
}: CancelModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleConfirm() {
    setError("");
    setLoading(true);
    try {
      await onConfirm();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao cancelar");
      setLoading(false);
    }
  }

  const [dd, mm] = slot.date.split("-");

  return (
    <Modal title="Cancelar reserva" onClose={onCancel} locked={loading}>
      <div className="rounded-md border border-ink/10 bg-field px-4 py-1">
        <DetailRow label="Campo" value={courtName} />
        <DetailRow label="Conta" value={accountName} />
        <DetailRow label="Data" value={`${dd}/${mm}`} />
        <DetailRow
          label="Hora"
          value={
            <span className="text-[15px] font-bold tracking-tight [font-stretch:125%]">
              {slot.time}
            </span>
          }
        />
      </div>

      <p className="text-[13px] leading-relaxed text-ink/70">
        Tem a certeza que deseja cancelar esta reserva?{" "}
        <span className="text-ink/50">Esta ação não pode ser desfeita.</span>
      </p>

      {onFavorite && (
        <button
          type="button"
          onClick={onFavorite}
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-court/30 bg-court/10 py-2.5 text-[14px] font-medium text-court transition-[transform,background-color] duration-150 ease-snap hover:bg-court/20 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <StarIcon className="h-4 w-4" />
          Guardar nos favoritos
        </button>
      )}

      {error && <ErrorNote message={error} />}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          className={ghostButton}
        >
          Voltar
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={loading}
          className="flex flex-1 items-center justify-center gap-2 rounded-md bg-alert-text py-2.5 text-[14px] font-semibold text-cream transition-[transform,opacity] duration-150 ease-snap active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <SpinnerIcon className="h-4 w-4 animate-spin" />A cancelar…
            </>
          ) : (
            <>
              <XIcon className="h-4 w-4" />
              Cancelar
            </>
          )}
        </button>
      </div>
    </Modal>
  );
}
