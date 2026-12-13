import { useEffect, useState } from "react";
import { DAY_NAMES } from "../core/utils";
import { useBulkBook } from "../features/favorites/hooks";
import type {
  AccountSummary,
  BulkBookItem,
  BulkBookResult,
  BulkBookSelection,
  FavoriteWithAvailability,
} from "../types";
import { AlertIcon, CheckIcon, XIcon } from "./ui";
import { Modal } from "./ui/Modal";

interface BulkBookModalProps {
  favorites: FavoriteWithAvailability[];
  accounts: AccountSummary[];
  onClose: () => void;
  onSuccess: () => void;
}

type WeekFilter = "this" | "next" | "both";
type Step = "select" | "review" | "processing" | "results";

const ghostButton =
  "rounded-md border border-ink/15 bg-field px-5 py-2.5 text-[14px] font-medium transition-[transform,background-color] duration-150 ease-snap hover:bg-cream active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";
const confirmButton =
  "flex-1 rounded-md bg-court py-2.5 text-[14px] font-semibold text-cream transition-[transform,background-color] duration-150 ease-snap hover:bg-court-deep active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";

export function BulkBookModal({
  favorites,
  accounts,
  onClose,
  onSuccess,
}: BulkBookModalProps) {
  const bulkBookMutation = useBulkBook();
  const [step, setStep] = useState<Step>("select");
  const [weekFilter, setWeekFilter] = useState<WeekFilter>("both");
  const [selections, setSelections] = useState<Map<string, BulkBookSelection>>(
    new Map(),
  );
  const [forceCancel, setForceCancel] = useState(false);
  const [result, setResult] = useState<BulkBookResult | null>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && step !== "processing") {
        onClose();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [step, onClose]);

  function parseTime(time: string): { hora: number; turno: number } {
    const parts = time.split(":");
    const hh = parseInt(parts[0] ?? "0", 10);
    const mm = parseInt(parts[1] ?? "0", 10);
    const minutosDesde8h = (hh - 8) * 60 + mm;
    const hora = minutosDesde8h / 60;
    return { hora, turno: 0 };
  }

  function getSelectableSlots(): BulkBookSelection[] {
    const slots: BulkBookSelection[] = [];

    for (const fav of favorites) {
      const { hora, turno } = parseTime(fav.time);

      for (const weekOffset of [0, 1] as const) {
        const week = weekOffset === 0 ? fav.thisWeek : fav.nextWeek;
        if (week.isPast) continue;

        slots.push({
          favoriteId: fav.id,
          weekOffset,
          accountId: fav.accountId,
          courtId: fav.courtId,
          dayOfWeek: fav.dayOfWeek,
          time: fav.time,
          date: week.date,
          dayIndex: fav.dayOfWeek,
          turno,
          hora,
          isAvailable: week.isAvailable,
          isConflict: week.isOurBooking || week.isBookedByOthers,
          conflictReason: week.isOurBooking
            ? "Já reservado"
            : week.isBookedByOthers
              ? "Ocupado por outro"
              : undefined,
        });
      }
    }

    return slots;
  }

  const selectableSlots = getSelectableSlots();

  const filteredSlots = selectableSlots.filter((slot) => {
    if (weekFilter === "this") return slot.weekOffset === 0;
    if (weekFilter === "next") return slot.weekOffset === 1;
    return true;
  });

  const selectedSlots = Array.from(selections.values()).filter(
    (s) => s.isAvailable || (s.isConflict && forceCancel),
  );

  const conflictingSlots = selectedSlots.filter((s) => s.isConflict);

  function toggleSlot(slot: BulkBookSelection) {
    const key = `${slot.favoriteId}-${slot.weekOffset}`;
    const newSelections = new Map(selections);
    if (newSelections.has(key)) {
      newSelections.delete(key);
    } else {
      newSelections.set(key, slot);
    }
    setSelections(newSelections);
  }

  function selectAll() {
    const newSelections = new Map(selections);
    for (const slot of filteredSlots) {
      const key = `${slot.favoriteId}-${slot.weekOffset}`;
      if (slot.isAvailable || (slot.isConflict && forceCancel)) {
        newSelections.set(key, slot);
      }
    }
    setSelections(newSelections);
  }

  function deselectAll() {
    setSelections(new Map());
  }

  async function handleConfirm() {
    setStep("processing");

    const bookings: BulkBookItem[] = selectedSlots.map((slot) => ({
      accountId: slot.accountId,
      courtId: slot.courtId,
      date: slot.date,
      dayIndex: slot.dayIndex,
      turno: slot.turno,
      hora: slot.hora,
      semana: slot.weekOffset,
    }));

    try {
      const res = await bulkBookMutation.mutateAsync({ bookings, forceCancel });
      setResult(res);
      setStep("results");
      onSuccess();
    } catch (e) {
      setResult({
        success: [],
        skipped: [],
        failed: [
          {
            accountId: "",
            courtId: 0,
            date: "",
            error: e instanceof Error ? e.message : "Erro desconhecido",
          },
        ],
      });
      setStep("results");
    }
  }

  function accountName(accountId: string): string {
    return accounts.find((a) => a.id === accountId)?.displayName ?? "?";
  }

  function favoriteName(favoriteId: string): string {
    const fav = favorites.find((f) => f.id === favoriteId);
    if (!fav) return "?";
    return (
      fav.name ??
      `Campo ${fav.courtId} — ${DAY_NAMES[fav.dayOfWeek]} ${fav.time}`
    );
  }

  function slotLabel(slot: BulkBookSelection): string {
    const weekLabel = slot.weekOffset === 0 ? "Esta semana" : "Próxima semana";
    return `${DAY_NAMES[slot.dayOfWeek]} ${slot.time} · ${weekLabel}`;
  }

  const slotsByAccount = new Map<string, BulkBookSelection[]>();
  for (const slot of selectedSlots) {
    const existing = slotsByAccount.get(slot.accountId) ?? [];
    existing.push(slot);
    slotsByAccount.set(slot.accountId, existing);
  }

  const title =
    step === "select"
      ? "Selecionar favoritos"
      : step === "review"
        ? "Revisar reservas"
        : step === "processing"
          ? "A processar…"
          : "Resultados";

  return (
    <Modal title={title} onClose={onClose} locked={step === "processing"} wide>
      {/* Select */}
      {step === "select" && (
        <div className="space-y-4">
          <div
            className="inline-flex overflow-hidden rounded-md border border-ink/15 bg-field"
            role="tablist"
            aria-label="Semana"
          >
            {(
              [
                { value: "this", label: "Esta" },
                { value: "next", label: "Próxima" },
                { value: "both", label: "Ambas" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={weekFilter === tab.value}
                onClick={() => setWeekFilter(tab.value)}
                className={`px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors duration-150 ease-snap ${
                  weekFilter === tab.value
                    ? "bg-court text-cream"
                    : "text-ink/60 hover:bg-ink/5 hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="max-h-80 space-y-1.5 overflow-y-auto">
            {filteredSlots.length === 0 ? (
              <p className="py-8 text-center font-mono text-[11px] uppercase tracking-[0.1em] text-ink/40">
                Nenhum slot disponível
              </p>
            ) : (
              filteredSlots.map((slot) => {
                const key = `${slot.favoriteId}-${slot.weekOffset}`;
                const isSelected = selections.has(key);
                const isDisabled = !slot.isAvailable && !forceCancel;

                return (
                  <label
                    key={key}
                    className={`flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2.5 transition-[background-color,border-color,opacity] duration-150 ease-snap ${
                      isSelected
                        ? "border-court/30 bg-court/10"
                        : isDisabled
                          ? "border-ink/10 bg-field opacity-45"
                          : "border-ink/10 bg-field hover:border-ink/25"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => !isDisabled && toggleSlot(slot)}
                      disabled={isDisabled}
                      className="mt-0.5 h-4 w-4 rounded-sm accent-[var(--color-court)]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium">
                        {favoriteName(slot.favoriteId)}
                      </span>
                      <span className="mt-0.5 block font-mono text-[11px] text-ink/50">
                        {slotLabel(slot)}
                      </span>
                      {slot.isConflict && (
                        <span className="mt-1 flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink/50">
                          <AlertIcon className="h-3 w-3" />
                          {slot.conflictReason}
                        </span>
                      )}
                    </span>
                    {slot.isAvailable && (
                      <span className="flex shrink-0 items-center gap-1 font-mono text-[10px] uppercase tracking-[0.08em] text-court">
                        <CheckIcon className="h-3 w-3" />
                        Livre
                      </span>
                    )}
                  </label>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between border-t border-ink/10 pt-3">
            <button
              type="button"
              onClick={
                selectedSlots.length === filteredSlots.length
                  ? deselectAll
                  : selectAll
              }
              className="font-mono text-[11px] uppercase tracking-[0.1em] text-court transition-colors duration-150 ease-snap hover:text-court-deep"
            >
              {selectedSlots.length === filteredSlots.length
                ? "Desmarcar todos"
                : "Selecionar todos"}
            </button>
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink/45">
              {selectedSlots.length} selecionados
            </span>
          </div>

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className={ghostButton}>
              Fechar
            </button>
            <button
              type="button"
              onClick={() => setStep("review")}
              disabled={selectedSlots.length === 0}
              className={confirmButton}
            >
              Continuar
            </button>
          </div>
        </div>
      )}

      {/* Review */}
      {step === "review" && (
        <div className="space-y-4">
          {conflictingSlots.length > 0 && (
            <label className="flex cursor-pointer items-start gap-3 rounded-md border border-alert-text/20 bg-alert-surface px-3.5 py-3">
              <input
                type="checkbox"
                checked={forceCancel}
                onChange={(e) => setForceCancel(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded-sm accent-[var(--color-court)]"
              />
              <span>
                <span className="block text-[14px] font-medium">
                  Cancelar reservas existentes
                </span>
                <span className="mt-0.5 block text-[12px] text-ink/55">
                  {conflictingSlots.length} slot(s) já reservados. Ativa para
                  cancelar e reservar de novo.
                </span>
              </span>
            </label>
          )}

          {Array.from(slotsByAccount.entries()).map(([accountId, slots]) => (
            <div key={accountId} className="space-y-1.5">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink/55">
                {accountName(accountId)}
              </p>
              {slots.map((slot) => {
                const key = `${slot.favoriteId}-${slot.weekOffset}`;
                return (
                  <div
                    key={key}
                    className={`flex items-center justify-between gap-3 rounded-md border px-3 py-2.5 ${
                      slot.isConflict && !forceCancel
                        ? "border-ink/10 bg-field opacity-55"
                        : "border-ink/10 bg-field"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium">
                        {slotLabel(slot)}
                      </p>
                      {slot.isConflict && (
                        <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-ink/45">
                          {slot.conflictReason} —{" "}
                          {forceCancel ? "Será substituído" : "Ignorado"}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleSlot(slot)}
                      className="shrink-0 rounded p-1 text-ink/40 transition-colors duration-150 ease-snap hover:bg-alert-surface hover:text-alert-text"
                      aria-label="Remover da seleção"
                    >
                      <XIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          ))}

          <p className="border-t border-ink/10 pt-3 text-center font-mono text-[11px] uppercase tracking-[0.08em] text-ink/45">
            {selectedSlots.length} reserva(s) a fazer
          </p>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setStep("select")}
              className={ghostButton}
            >
              Voltar
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={selectedSlots.length === 0}
              className={confirmButton}
            >
              Confirmar {selectedSlots.length}
            </button>
          </div>
        </div>
      )}

      {/* Processing */}
      {step === "processing" && (
        <div className="space-y-4 py-6">
          <div className="flex items-center justify-center">
            <span className="ball-loading inline-block h-6 w-6">
              <svg
                viewBox="0 0 24 24"
                className="h-full w-full"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="11" fill="#d8f34f" />
              </svg>
            </span>
          </div>
          <p className="text-center font-mono text-[11px] uppercase tracking-[0.1em] text-ink/50">
            A processar {selectedSlots.length} reserva(s)…
          </p>
        </div>
      )}

      {/* Results */}
      {step === "results" && result && (
        <div className="space-y-5">
          <div className="grid grid-cols-3 divide-x divide-ink/10 rounded-md border border-ink/10 bg-field">
            {(
              [
                {
                  count: result.success.length,
                  label: "Sucesso",
                  tone: "text-court",
                },
                {
                  count: result.skipped.length,
                  label: "Ignoradas",
                  tone: "text-ink/60",
                },
                {
                  count: result.failed.length,
                  label: "Falharam",
                  tone: "text-alert-text",
                },
              ] as const
            ).map((stat) => (
              <div key={stat.label} className="px-2 py-4 text-center">
                <div
                  className={`text-2xl font-bold tracking-tight [font-stretch:125%] ${stat.tone}`}
                >
                  {stat.count}
                </div>
                <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.1em] text-ink/45">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>

          {result.success.length > 0 && (
            <div className="space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-court">
                Reservados com sucesso
              </p>
              <div className="space-y-1">
                {result.success.map((s) => {
                  const slot = selectedSlots.find(
                    (sel) => sel.courtId === s.courtId && sel.date === s.date,
                  );
                  return (
                    <p
                      key={`${s.accountId}-${s.courtId}-${s.date}`}
                      className="text-[13px] text-ink/75"
                    >
                      Campo {s.courtId} · {s.date} ·{" "}
                      {slot ? accountName(slot.accountId) : ""}
                    </p>
                  );
                })}
              </div>
            </div>
          )}

          {result.skipped.length > 0 && (
            <div className="space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink/55">
                Ignoradas
              </p>
              <div className="space-y-1">
                {result.skipped.map((s) => (
                  <p
                    key={`${s.accountId}-${s.courtId}-${s.date}-${s.reason}`}
                    className="text-[13px] text-ink/60"
                  >
                    Campo {s.courtId} · {s.date} ·{" "}
                    {s.reason === "already-booked-by-us"
                      ? "já reservado"
                      : s.reason === "booked-by-others"
                        ? "ocupado por outro"
                        : s.reason === "past"
                          ? "já passou"
                          : "cancelamento não autorizado"}
                  </p>
                ))}
              </div>
            </div>
          )}

          {result.failed.length > 0 && (
            <div className="space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-alert-text">
                Falharam
              </p>
              <div className="space-y-1">
                {result.failed.map((s) => (
                  <p
                    key={`${s.error}-${s.courtId}-${s.date}`}
                    className="text-[13px] text-alert-text"
                  >
                    Campo {s.courtId} · {s.date} · {s.error}
                  </p>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className={`${confirmButton} w-full`}
          >
            Fechar
          </button>
        </div>
      )}
    </Modal>
  );
}
