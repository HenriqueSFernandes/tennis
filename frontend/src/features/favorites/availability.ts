// Favorite availability against the scraped schedule weeks. Pure functions —
// given favorites, the cached weeks and accounts, produce the enriched
// list the Dashboard, FavoritesSection and BulkBookModal render.

import { computeDateForWeek, parseDate } from "../../core/utils";
import type {
  AccountSummary,
  CourtSchedule,
  Favorite,
  FavoriteWithAvailability,
  WeekAvailability,
} from "../../types";

export interface ScheduleWeek {
  weekOffset: number;
  courts: CourtSchedule[];
}

function weekAvailability(
  fav: Favorite,
  week: ScheduleWeek | undefined,
  dateStr: string,
): Omit<WeekAvailability, "weekOffset" | "date"> {
  const [day, month, year] = dateStr.split("-").map(Number);
  const slotDate = new Date(year ?? 0, (month ?? 1) - 1, day ?? 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const isPast = slotDate.getTime() < today.getTime();

  const court = week?.courts.find((c) => c.courtId === fav.courtId);
  const slot = court?.slots.find(
    (s) => s.dayIndex === fav.dayOfWeek && s.time === fav.time,
  );

  if (isPast) {
    return {
      isAvailable: false,
      isBookedByOthers: false,
      isOurBooking: false,
      isPast: true,
    };
  }
  if (!slot) {
    return {
      isAvailable: false,
      isBookedByOthers: false,
      isOurBooking: false,
      isPast: false,
    };
  }
  if (slot.isOurs) {
    return {
      isAvailable: false,
      isBookedByOthers: false,
      isOurBooking: true,
      isPast: false,
    };
  }
  if (slot.bookedBy) {
    return {
      isAvailable: false,
      isBookedByOthers: true,
      isOurBooking: false,
      isPast: false,
    };
  }
  return {
    isAvailable: true,
    isBookedByOthers: false,
    isOurBooking: false,
    isPast: false,
  };
}

/** Enrich favorites with this/next week availability and the next
 *  occurrence date, sorted by soonest occurrence. */
export function withAvailability(
  favorites: Favorite[],
  weeks: ScheduleWeek[],
  accounts: AccountSummary[],
): FavoriteWithAvailability[] {
  const enriched = favorites.map((fav) => {
    const thisWeekDate = computeDateForWeek(0, fav.dayOfWeek);
    const nextWeekDate = computeDateForWeek(1, fav.dayOfWeek);

    const thisWeek = {
      ...weekAvailability(
        fav,
        weeks.find((w) => w.weekOffset === 0),
        thisWeekDate,
      ),
      weekOffset: 0,
      date: thisWeekDate,
    };
    const nextWeek = {
      ...weekAvailability(
        fav,
        weeks.find((w) => w.weekOffset === 1),
        nextWeekDate,
      ),
      weekOffset: 1,
      date: nextWeekDate,
    };

    const aDate = parseDate(thisWeekDate);
    const bDate = parseDate(nextWeekDate);
    const nextDate =
      aDate && bDate
        ? aDate <= bDate
          ? thisWeekDate
          : nextWeekDate
        : thisWeekDate;

    return { ...fav, thisWeek, nextWeek, nextDate };
  });

  return enriched.sort((a, b) => {
    const aDate = parseDate(a.nextDate);
    const bDate = parseDate(b.nextDate);

    if (aDate && bDate && aDate.getTime() !== bDate.getTime()) {
      return aDate.getTime() - bDate.getTime();
    }
    if (a.time !== b.time) {
      return a.time.localeCompare(b.time);
    }
    if (a.courtId !== b.courtId) {
      return a.courtId - b.courtId;
    }

    const aName =
      accounts.find((acc) => acc.id === a.accountId)?.displayName ?? "";
    const bName =
      accounts.find((acc) => acc.id === b.accountId)?.displayName ?? "";
    return aName.localeCompare(bName);
  });
}

/** Active bookings across the given weeks, derived from slots marked as
 *  ours: future ones only, soonest first. */
export interface ActiveBooking {
  accountId: string;
  username: string;
  displayName: string;
  courtId: number;
  date: string;
  time: string;
}

export function activeBookings(
  weeks: ScheduleWeek[],
  accounts: AccountSummary[],
): ActiveBooking[] {
  const now = new Date();

  const bookings = weeks.flatMap((week) =>
    week.courts.flatMap((court) =>
      court.slots
        .filter((slot) => slot.isOurs)
        .map((slot) => {
          const acc = accounts.find((a) => a.id === slot.ourAccountId);
          return {
            accountId: slot.ourAccountId ?? "",
            username: acc?.username ?? slot.bookedBy ?? "",
            displayName: acc?.displayName ?? slot.bookedBy ?? "",
            courtId: court.courtId,
            date: slot.date,
            time: slot.time,
          };
        }),
    ),
  );

  return bookings
    .filter((b) => {
      const [dd = 0, mm = 1, yyyy = 1970] = b.date.split("-").map(Number);
      const [hh = 0, min = 0] = b.time.split(":").map(Number);
      const expiresAt = new Date(yyyy, mm - 1, dd, hh + 1, min);
      return expiresAt > now;
    })
    .sort((a, b) => {
      const dateA = a.date.split("-").reverse().join("");
      const dateB = b.date.split("-").reverse().join("");
      if (dateA !== dateB) return dateA.localeCompare(dateB);
      return (a.time ?? "").localeCompare(b.time ?? "");
    });
}
