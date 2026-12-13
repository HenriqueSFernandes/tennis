import { useCallback, useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { PageHeader, RefreshIcon, SectionHeading } from "../components/ui";
import { AddFavoriteModal } from "../components/AddFavoriteModal";
import { BookingModal, CancelModal } from "../components/BookingModal";
import { CourtGrid } from "../components/CourtGrid";
import { CourtGridSkeleton } from "../components/ui";
import { useDataCache } from "../DataCacheContext";
import { book, cancelBook } from "../features/bookings/api";
import {
  addFavorite,
  deleteFavorite,
  getFavorites,
} from "../features/favorites/api";
import { getFriendsBookings } from "../features/friends/api";
import type {
  AccountSummary,
  Favorite,
  FriendBooking,
  ScheduleResponse,
  ScheduleSlot,
} from "../types";

const WEEK_LABELS = ["Esta semana", "Próxima semana"] as const;
const FRIEND_TOGGLE_KEY = "rio-tinto-show-friend-bookings";

export function Schedule() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { getSchedule, getAccounts, invalidate, refresh, staleKeys } =
    useDataCache();
  const [weekOffset, setWeekOffset] = useState(() => {
    const weekParam = searchParams.get("week");
    return weekParam ? parseInt(weekParam, 10) : 0;
  });
  const [schedule, setSchedule] = useState<ScheduleResponse | null>(null);
  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [weekDirection, setWeekDirection] = useState<"next" | "prev" | null>(
    null,
  );

  const [showFriendBookings, setShowFriendBookings] = useState(() => {
    return localStorage.getItem(FRIEND_TOGGLE_KEY) === "true";
  });
  const [friendBookings, setFriendBookings] = useState<FriendBooking[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(false);

  // Modal state
  const [bookSlot, setBookSlot] = useState<ScheduleSlot | null>(null);
  const [bookCourtId, setBookCourtId] = useState<number | null>(null);
  const [bookPreselectedAccountId, setBookPreselectedAccountId] = useState<
    string | undefined
  >(undefined);
  const [cancelSlot, setCancelSlot] = useState<ScheduleSlot | null>(null);
  const [cancelCourtId, setCancelCourtId] = useState<number | null>(null);
  const [addFavoriteSlot, setAddFavoriteSlot] = useState<ScheduleSlot | null>(
    null,
  );
  const [addFavoriteCourtId, setAddFavoriteCourtId] = useState<number | null>(
    null,
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [s, a, f] = await Promise.all([
        getSchedule(weekOffset),
        getAccounts(),
        getFavorites(),
      ]);
      setSchedule(s);
      setAccounts(a);
      setFavorites(f);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao carregar horário");
    } finally {
      setLoading(false);
    }
  }, [weekOffset, getSchedule, getAccounts]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!showFriendBookings) {
      setFriendBookings([]);
      return;
    }

    async function loadFriendBookings() {
      setLoadingFriends(true);
      try {
        setFriendBookings(await getFriendsBookings(weekOffset));
      } catch (e) {
        console.error("Failed to load friend bookings:", e);
      } finally {
        setLoadingFriends(false);
      }
    }

    loadFriendBookings();
  }, [showFriendBookings, weekOffset]);

  useEffect(() => {
    if (weekDirection) {
      const timer = setTimeout(() => setWeekDirection(null), 250);
      return () => clearTimeout(timer);
    }
  }, [weekDirection]);

  // Preselected slot from navigation (e.g. from favorites) opens the
  // booking dialog directly.
  useEffect(() => {
    if (!schedule || loading) return;
    const state = location.state as {
      preselectedSlot?: {
        courtId: number;
        dayOfWeek: number;
        time: string;
        accountId?: string;
      };
    } | null;
    if (!state?.preselectedSlot) return;

    const { courtId, dayOfWeek, time, accountId } = state.preselectedSlot;
    const court = schedule.courts.find((c) => c.courtId === courtId);
    const slot = court?.slots.find(
      (s) => s.dayIndex === dayOfWeek && s.time === time,
    );
    if (!slot) return;

    // Clear the location state to prevent re-opening on re-renders
    window.history.replaceState({}, "");

    if (!slot.isOurs && !slot.bookedBy) {
      setBookSlot(slot);
      setBookCourtId(courtId);
      setBookPreselectedAccountId(accountId);
    }
  }, [schedule, loading, location.state]);

  const handleRefresh = async () => {
    setLoading(true);
    try {
      await refresh();
      await loadData();
      if (showFriendBookings) {
        setFriendBookings(await getFriendsBookings(weekOffset));
      }
    } catch {
      // errors handled inside loadData / DataCacheContext
    } finally {
      setLoading(false);
    }
  };

  const isScheduleStale = staleKeys.has(`schedule:${weekOffset}`);

  function handleSlotClick(slot: ScheduleSlot, courtId: number) {
    if (slot.isOurs) {
      setCancelSlot(slot);
      setCancelCourtId(courtId);
    } else if (!slot.bookedBy) {
      setBookSlot(slot);
      setBookCourtId(courtId);
    }
  }

  function goToWeek(offset: number) {
    setWeekDirection(offset > weekOffset ? "next" : "prev");
    setWeekOffset(offset);
  }

  async function handleToggleFavorite(
    slot: ScheduleSlot,
    courtId: number,
    isFavorited: boolean,
  ) {
    if (isFavorited) {
      const fav = favorites.find(
        (f) =>
          f.dayOfWeek === slot.dayIndex &&
          f.time === slot.time &&
          f.courtId === courtId,
      );
      if (fav) {
        await deleteFavorite(fav.id);
      }
      setFavorites(await getFavorites());
    } else {
      setAddFavoriteSlot(slot);
      setAddFavoriteCourtId(courtId);
    }
  }

  async function handleAddFavorite(accountId: string) {
    if (!addFavoriteSlot || !addFavoriteCourtId) return;
    await addFavorite({
      accountId,
      courtId: addFavoriteCourtId,
      dayOfWeek: addFavoriteSlot.dayIndex,
      time: addFavoriteSlot.time,
    });
    setAddFavoriteSlot(null);
    setAddFavoriteCourtId(null);
    setFavorites(await getFavorites());
  }

  async function handleBook(accountId: string) {
    if (!bookSlot || !bookCourtId) return;
    await book({
      accountId,
      courtId: bookCourtId,
      date: bookSlot.date,
      dayIndex: bookSlot.dayIndex,
      turno: bookSlot.turno,
      hora: bookSlot.hora,
      time: bookSlot.time,
      semana: weekOffset,
    });
    invalidate(`schedule:${weekOffset}`);
    setBookSlot(null);
    setBookCourtId(null);
    setBookPreselectedAccountId(undefined);
    await loadData();
  }

  async function handleCancel() {
    if (!cancelSlot || !cancelCourtId) return;
    await cancelBook({
      accountId: cancelSlot.ourAccountId ?? "",
      courtId: cancelCourtId,
      date: cancelSlot.date,
      dayIndex: cancelSlot.dayIndex,
      turno: cancelSlot.turno,
      hora: cancelSlot.hora,
      semana: weekOffset,
    });
    invalidate(`schedule:${weekOffset}`);
    setCancelSlot(null);
    setCancelCourtId(null);
    await loadData();
  }

  const bookSlotCourt =
    bookSlot && bookCourtId
      ? schedule?.courts.find((c) => c.courtId === bookCourtId)
      : null;
  const cancelSlotCourt =
    cancelSlot && cancelCourtId
      ? schedule?.courts.find((c) => c.courtId === cancelCourtId)
      : null;
  const addFavoriteSlotCourt =
    addFavoriteSlot && addFavoriteCourtId
      ? schedule?.courts.find((c) => c.courtId === addFavoriteCourtId)
      : null;

  const cancelAccountName = cancelSlot?.ourAccountId
    ? (accounts.find((a) => a.id === cancelSlot.ourAccountId)?.displayName ??
      "?")
    : "?";

  const ourBookingsCount =
    schedule?.courts.reduce(
      (total, court) => total + court.slots.filter((s) => s.isOurs).length,
      0,
    ) ?? 0;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <PageHeader
        title="Campos"
        subtitle={
          loading
            ? "A carregar os campos…"
            : ourBookingsCount > 0
              ? `${ourBookingsCount} reserva${ourBookingsCount !== 1 ? "s" : ""} esta semana`
              : "Sem reservas nesta semana"
        }
        actions={
          <button
            onClick={handleRefresh}
            disabled={loading}
            className={`flex h-9 w-9 items-center justify-center rounded-md border border-ink/15 bg-cream text-ink/60 transition-[transform,background-color,color] duration-150 ease-snap hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-court/40 active:scale-[0.95] disabled:cursor-not-allowed disabled:opacity-40 ${
              isScheduleStale && !loading ? "campo-pulse" : ""
            }`}
            title="Atualizar"
            type="button"
          >
            <RefreshIcon className="h-4.5 w-4.5" />
          </button>
        }
      />

      {/* Week segmented control + friend toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <div
            className="inline-flex overflow-hidden rounded-md border border-ink/15 bg-cream"
            role="tablist"
            aria-label="Semana"
          >
            {WEEK_LABELS.map((label, offset) => (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={weekOffset === offset}
                onClick={() => goToWeek(offset)}
                className={`px-4 py-2 font-mono text-[11px] uppercase tracking-[0.1em] transition-[background-color,color] duration-150 ease-snap active:scale-[0.98] ${
                  weekOffset === offset
                    ? "bg-court text-cream"
                    : "text-ink/60 hover:bg-ink/5 hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Current-week indicator line (restored from the old nav) */}
          <div className="flex gap-1.5" aria-hidden="true">
            {WEEK_LABELS.map((label, offset) => (
              <span
                key={label}
                className={`h-[3px] flex-1 rounded-full transition-colors duration-200 ease-snap ${
                  weekOffset === offset ? "bg-court" : "bg-ink/15"
                }`}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <SectionHeading>
            <span className="flex items-center gap-2">
              Reservas de amigos
              {loadingFriends && (
                <span
                  className="campo-skeleton inline-block h-3 w-16 rounded-sm"
                  aria-hidden="true"
                />
              )}
              {showFriendBookings && friendBookings.length > 0 && (
                <span className="text-ink/35">· {friendBookings.length}</span>
              )}
            </span>
          </SectionHeading>
          <button
            type="button"
            onClick={() => {
              const next = !showFriendBookings;
              setShowFriendBookings(next);
              localStorage.setItem(FRIEND_TOGGLE_KEY, String(next));
            }}
            className={`relative h-5 w-9 rounded-full transition-colors duration-200 ease-snap ${
              showFriendBookings ? "bg-court" : "bg-ink/15"
            }`}
            role="switch"
            aria-checked={showFriendBookings}
            aria-label="Mostrar reservas de amigos"
          >
            <span
              className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full border border-ink/10 bg-field transition-transform duration-200 ease-snap ${
                showFriendBookings ? "translate-x-4" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-alert-text/15 bg-alert-surface px-3.5 py-3"
        >
          <p className="text-[13px] leading-snug text-alert-text">{error}</p>
        </div>
      )}

      {loading ? (
        <div className="space-y-5">
          <CourtGridSkeleton />
          <CourtGridSkeleton />
        </div>
      ) : schedule ? (
        <div
          key={`week-${weekOffset}`}
          className={`space-y-5 ${weekDirection ? `week-transition-${weekDirection}` : ""}`}
        >
          {schedule.courts.map((court) => (
            <CourtGrid
              key={court.courtId}
              schedule={court}
              accounts={accounts}
              favorites={favorites}
              friendBookings={friendBookings}
              onSlotClick={handleSlotClick}
              onToggleFavorite={handleToggleFavorite}
            />
          ))}
        </div>
      ) : null}

      {/* Modals */}
      {bookSlot && bookSlotCourt && (
        <BookingModal
          slot={bookSlot}
          courtName={bookSlotCourt.courtName}
          accounts={accounts}
          preselectedAccountId={bookPreselectedAccountId}
          onConfirm={handleBook}
          onCancel={() => {
            setBookSlot(null);
            setBookPreselectedAccountId(undefined);
          }}
        />
      )}

      {cancelSlot && cancelSlotCourt && (
        <CancelModal
          slot={cancelSlot}
          courtName={cancelSlotCourt.courtName}
          accountName={cancelAccountName}
          onConfirm={handleCancel}
          onCancel={() => setCancelSlot(null)}
        />
      )}

      {addFavoriteSlot && addFavoriteSlotCourt && (
        <AddFavoriteModal
          slot={addFavoriteSlot}
          courtName={addFavoriteSlotCourt.courtName}
          accounts={accounts}
          preselectedAccountId={
            addFavoriteSlot.isOurs ? addFavoriteSlot.ourAccountId : undefined
          }
          onConfirm={handleAddFavorite}
          onCancel={() => {
            setAddFavoriteSlot(null);
            setAddFavoriteCourtId(null);
          }}
        />
      )}
    </div>
  );
}
