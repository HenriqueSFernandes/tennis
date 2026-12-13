import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { DAY_SHORT } from "../core/utils";
import type {
  AccountSummary,
  CourtSchedule,
  Favorite,
  FriendBooking,
  ScheduleSlot,
} from "../types";
import { ClockIcon, PlusIcon, StarIcon } from "./ui";
import { BallMark } from "./ui/BallMark";

// The chalk-line grid: hairline cells, one flat color per state, the
// optic ring for favorites, the ball in the court header. Same contract
// and interactions as before — book by clicking a free slot, cancel by
// clicking ours, star to favorite.

interface CourtGridProps {
  schedule: CourtSchedule;
  accounts: AccountSummary[];
  favorites?: Favorite[];
  friendBookings?: FriendBooking[];
  onSlotClick: (slot: ScheduleSlot, courtId: number) => void;
  onToggleFavorite?: (
    slot: ScheduleSlot,
    courtId: number,
    isFavorited: boolean,
  ) => void;
}

function toMinutes(time: string): number {
  const [hh = 0, mm = 0] = time.split(":").map(Number);
  return hh * 60 + mm;
}

export function CourtGrid({
  schedule,
  accounts,
  favorites = [],
  friendBookings = [],
  onSlotClick,
  onToggleFavorite,
}: CourtGridProps) {
  // Re-render every 30s so the now-line stays on the current time.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  const nowMinutes =
    now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const [nowLineTopPx, setNowLineTopPx] = useState<number | null>(null);
  const todayIndex = schedule.weekDates.findIndex((d) => isTodayDate(d));

  const times = Array.from(new Set(schedule.slots.map((s) => s.time))).sort();

  // Where the current time falls inside a slot row (null outside slot
  // hours, or when today isn't in the displayed week).
  // Position the single full-width now-line from the real row geometry.
  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const currentTime = times.find((t) => nowLineTopForTime(t) !== null);
    const pct = currentTime ? nowLineTopForTime(currentTime) : null;
    if (!currentTime || pct === null) {
      setNowLineTopPx((prev) => (prev === null ? prev : null));
      return;
    }
    const rows = body.querySelectorAll("tbody tr");
    const row = rows[times.indexOf(currentTime)];
    if (!row) return;
    const bodyRect = body.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    const top = rowRect.top - bodyRect.top + (pct / 100) * rowRect.height;
    setNowLineTopPx((prev) =>
      prev !== null && Math.abs(prev - top) < 0.5 ? prev : top,
    );
  });

  function nowLineTopForTime(time: string): number | null {
    if (todayIndex === -1) return null;
    const start = toMinutes(time);
    const next = times[times.indexOf(time) + 1];
    const duration = next ? toMinutes(next) - start : 60;
    if (nowMinutes < start || nowMinutes >= start + duration) return null;
    return ((nowMinutes - start) / duration) * 100;
  }

  const slotMap = new Map<string, ScheduleSlot>();
  for (const slot of schedule.slots) {
    slotMap.set(`${slot.dayIndex}-${slot.time}`, slot);
  }

  const favoriteMap = new Map<string, Favorite>();
  for (const fav of favorites) {
    favoriteMap.set(`${fav.dayOfWeek}-${fav.time}-${fav.courtId}`, fav);
  }

  const friendBookingMap = new Map<string, FriendBooking>();
  for (const fb of friendBookings) {
    if (fb.courtId === schedule.courtId) {
      const dayIndex = schedule.weekDates.indexOf(fb.date);
      if (dayIndex !== -1) {
        friendBookingMap.set(`${dayIndex}-${fb.time}`, fb);
      }
    }
  }

  function isPastDate(date: string): boolean {
    if (!date) return false;
    const [dd, mm, yyyy] = date.split("-").map(Number);
    const d = new Date(yyyy ?? 0, (mm ?? 1) - 1, dd ?? 1);
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return d < now;
  }

  function isTodayDate(date: string): boolean {
    if (!date) return false;
    const [dd, mm, yyyy] = date.split("-").map(Number);
    const today = new Date();
    return (
      (yyyy ?? 0) === today.getFullYear() &&
      (mm ?? 1) - 1 === today.getMonth() &&
      (dd ?? 1) === today.getDate()
    );
  }

  function accountName(accountId: string): string {
    return accounts.find((a) => a.id === accountId)?.displayName ?? "?";
  }

  function firstName(name: string): string {
    return name.split(" ")[0] ?? name;
  }

  const ourBookingsCount = schedule.slots.filter((s) => s.isOurs).length;

  return (
    <div className="overflow-hidden rounded-md border border-ink/10 bg-cream">
      {/* Court header */}
      <div className="flex items-center justify-between gap-3 border-b border-ink/10 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-block h-4 w-4">
            <BallMark className="h-full w-full" />
          </span>
          <h3 className="text-[15px] font-bold uppercase tracking-tight [font-stretch:125%]">
            {schedule.courtName}
          </h3>
        </div>
        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-ink/50">
          {ourBookingsCount > 0
            ? `${ourBookingsCount} reserva${ourBookingsCount !== 1 ? "s" : ""}`
            : "Sem reservas"}
        </p>
      </div>

      {/* Grid */}
      <div className="overflow-x-auto">
        <div ref={bodyRef} className="relative min-w-[520px]">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-ink/10">
                <th className="w-14 px-2 py-2.5 text-left align-top">
                  <ClockIcon className="h-4 w-4 text-ink/35" />
                </th>
                {schedule.weekDates.map((date, dayIdx) => {
                  const [dd, mm] = date.split("-");
                  const today = isTodayDate(date);
                  const past = isPastDate(date);

                  return (
                    <th
                      key={date}
                      className={`px-1 py-2.5 text-center font-normal ${past ? "opacity-35" : ""}`}
                    >
                      <div
                        className={`font-mono text-[11px] uppercase tracking-[0.08em] ${
                          today ? "text-ink" : "text-ink/50"
                        }`}
                      >
                        {DAY_SHORT[dayIdx]}
                      </div>
                      <div
                        className={`mt-0.5 flex items-center justify-center gap-1 font-mono text-[11px] ${
                          today ? "font-semibold text-ink" : "text-ink/45"
                        }`}
                      >
                        {dd}/{mm}
                        {today && <span className="ball-dot" />}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {times.map((time) => {
                const rowNowTop = nowLineTopForTime(time);
                return (
                  <tr key={time} className="border-t border-ink/10">
                    <td
                      className={`relative px-2 py-1.5 ${rowNowTop !== null ? "align-top" : ""}`}
                    >
                      {rowNowTop !== null && (
                        <>
                          {/* The pillow: current time, sitting on the line */}
                          <span
                            className="absolute left-1 z-10 -translate-y-1/2 rounded-full bg-court px-1.5 py-px font-mono text-[9px] font-bold tracking-wide text-cream"
                            style={{ top: `${rowNowTop}%` }}
                          >
                            {String(now.getHours()).padStart(2, "0")}:
                            {String(now.getMinutes()).padStart(2, "0")}
                          </span>
                        </>
                      )}
                      <span
                        className={`relative z-10 flex flex-col gap-0.5 ${
                          rowNowTop !== null
                            ? "justify-start pt-0.5"
                            : "justify-center"
                        }`}
                      >
                        <span className="whitespace-nowrap font-mono text-[11px] font-medium text-ink/50">
                          {time}
                        </span>
                      </span>
                    </td>
                    {schedule.weekDates.map((date, dayIdx) => {
                      const slot = slotMap.get(`${dayIdx}-${time}`);
                      const past = isPastDate(date ?? "");
                      const favorited = !!favoriteMap.get(
                        `${dayIdx}-${time}-${schedule.courtId}`,
                      );
                      const friendBooking = friendBookingMap.get(
                        `${dayIdx}-${time}`,
                      );
                      const clickable =
                        !!slot && !past && (slot.isOurs || !slot.bookedBy);

                      const nowLineTop = rowNowTop;

                      return (
                        <td
                          key={`${date}-${time}`}
                          className="group relative p-0.5"
                        >
                          <div
                            className={`flex min-h-[38px] items-center justify-center rounded-sm px-1 py-2 text-center text-[11px] select-none transition-[background-color,border-color,color] duration-150 ease-snap ${slotClass()} ${clickable ? "cursor-pointer active:scale-[0.96]" : ""}`}
                            onClick={() =>
                              clickable &&
                              slot &&
                              onSlotClick(slot, schedule.courtId)
                            }
                            title={tooltip()}
                          >
                            {cellContent()}
                          </div>

                          {!past && slot && onToggleFavorite && (
                            <button
                              type="button"
                              data-favorited={favorited}
                              className={`slot-star absolute top-1 right-1 rounded p-0.5 transition-opacity duration-150 ease-snap hover:bg-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-court/40 ${
                                favorited
                                  ? "opacity-100"
                                  : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                              }`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleFavorite(
                                  slot,
                                  schedule.courtId,
                                  favorited,
                                );
                              }}
                              title={
                                favorited
                                  ? "Remover dos favoritos"
                                  : "Adicionar aos favoritos"
                              }
                            >
                              <StarIcon
                                className={`h-3 w-3 ${favorited ? "text-court" : "text-ink/45 hover:text-court"}`}
                                filled={favorited}
                              />
                            </button>
                          )}
                        </td>
                      );

                      function slotClass(): string {
                        if (!slot) return "bg-transparent";
                        if (past) return "bg-ink/[0.04] text-ink/30";
                        if (slot.isOurs)
                          return "bg-court font-medium text-cream hover:bg-court-deep";
                        if (friendBooking)
                          return "border border-court/50 bg-court/10 font-medium text-court";
                        if (favorited && !slot.bookedBy)
                          return "border border-optic bg-optic/25 text-ink";
                        if (slot.bookedBy)
                          return "border border-alert-text/10 bg-alert-surface/60 text-alert-text/50";
                        return "border border-ink/10 bg-field text-ink/70 hover:border-court/40 hover:text-ink";
                      }

                      function cellContent(): React.ReactNode {
                        if (!slot) return null;
                        if (slot.isOurs) {
                          return (
                            <span className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-90">
                              {firstName(accountName(slot.ourAccountId ?? ""))}
                            </span>
                          );
                        }
                        if (friendBooking) {
                          return (
                            <span className="font-mono text-[10px] uppercase tracking-[0.05em]">
                              {firstName(friendBooking.friendName)}
                            </span>
                          );
                        }
                        if (slot.bookedBy) {
                          return slot.bookedByName &&
                            slot.bookedByName !== "**" &&
                            slot.bookedByName.trim() !== "" ? (
                            <span className="flex flex-col items-center gap-0.5">
                              <span className="h-1.5 w-1.5 rounded-full bg-alert-text/40" />
                              <span className="max-w-full truncate font-mono text-[10px]">
                                {firstName(slot.bookedByName)}
                              </span>
                            </span>
                          ) : (
                            <span className="h-1.5 w-1.5 rounded-full bg-alert-text/40" />
                          );
                        }
                        if (past) return <span>—</span>;
                        return (
                          <PlusIcon className="h-3.5 w-3.5 opacity-0 transition-opacity duration-150 ease-snap group-hover:opacity-60" />
                        );
                      }

                      function tooltip(): string {
                        if (!slot || past) return "";
                        if (slot.isOurs) {
                          return `Reservado por ${accountName(slot.ourAccountId ?? "")} — clica para cancelar`;
                        }
                        if (friendBooking) {
                          return `Reservado por ${friendBooking.friendName}`;
                        }
                        if (slot.bookedBy) {
                          return `Reservado por ${slot.bookedByName ?? slot.bookedBy}`;
                        }
                        if (favorited) return "Favorito — clica para reservar";
                        return "Clica para reservar";
                      }
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {nowLineTopPx !== null && (
            <span
              className="pointer-events-none absolute right-0 left-0 z-20 h-[2px] bg-court/85 shadow-[0_0_0_1px_color-mix(in_oklab,var(--color-cream)_55%,transparent)]"
              style={{ top: nowLineTopPx }}
              aria-hidden="true"
            />
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-ink/10 px-4 py-2.5">
        <LegendSwatch className="bg-court" label="A tua reserva" />
        <LegendSwatch
          className="border border-court/50 bg-court/10"
          label="Amigo"
        />
        <LegendSwatch className="bg-alert-surface/60" dot label="Ocupado" />
        <LegendSwatch className="border border-ink/10 bg-field" label="Livre" />
        <LegendSwatch
          className="border border-optic bg-optic/25"
          label="Favorito"
        />
        <LegendSwatch className="bg-ink/[0.04]" label="Passado" />
      </div>
    </div>
  );
}

function LegendSwatch({
  className,
  label,
  dot,
}: {
  className: string;
  label: string;
  dot?: boolean;
}) {
  return (
    <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-ink/45">
      <span
        className={`flex h-3 w-3 items-center justify-center rounded-sm ${className}`}
      >
        {dot && <span className="h-1 w-1 rounded-full bg-alert-text/40" />}
      </span>
      {label}
    </span>
  );
}
