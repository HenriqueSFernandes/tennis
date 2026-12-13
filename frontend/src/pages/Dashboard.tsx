import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BulkBookModal } from "../components/BulkBookModal";
import { AccountsStrip } from "../components/dashboard/AccountsStrip";
import { BookingsList } from "../components/dashboard/BookingsList";
import { FavoritesSection } from "../components/FavoritesSection";
import {
  ArrowRightIcon,
  CalendarExportIcon,
  CalendarIcon,
  EmptyState,
  ErrorAlert,
  PageHeader,
  PlusIcon,
  RefreshIcon,
  SectionHeading,
  StarIcon,
} from "../components/ui";
import { useAccounts } from "../features/accounts/hooks";
import { useBookingMutations } from "../features/bookings/hooks";
import {
  type ActiveBooking,
  activeBookings,
  type ScheduleWeek,
  withAvailability,
} from "../features/favorites/availability";
import {
  useFavoriteMutations,
  useFavorites,
} from "../features/favorites/hooks";
import { useSchedule } from "../features/schedule/hooks";

// The scoresheet: active bookings as ledger rows, favorites with live
// week state, accounts with their status. All data flows through the
// availability module — the page only renders.

export function Dashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const schedule0 = useSchedule(0);
  const schedule1 = useSchedule(1);
  const { accounts, isPending: accountsPending } = useAccounts();
  const favoritesQuery = useFavorites();
  const favorites = favoritesQuery.data ?? [];
  const { deleteFavorite, updateFavorite } = useFavoriteMutations();
  const { exportBookings, isExporting } = useBookingMutations();
  const [showBulkBookModal, setShowBulkBookModal] = useState(false);
  const [exportError, setExportError] = useState("");

  const weeks = useMemo<ScheduleWeek[]>(() => {
    const result: ScheduleWeek[] = [];
    if (schedule0.data) {
      result.push({ weekOffset: 0, courts: schedule0.data.courts });
    }
    if (schedule1.data) {
      result.push({ weekOffset: 1, courts: schedule1.data.courts });
    }
    return result;
  }, [schedule0.data, schedule1.data]);

  const bookings: ActiveBooking[] = useMemo(
    () => activeBookings(weeks, accounts),
    [weeks, accounts],
  );

  const bookingsPending = schedule0.isPending || schedule1.isPending;
  const refreshing =
    schedule0.isFetching || schedule1.isFetching || favoritesQuery.isFetching;

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ["schedule"] });
    queryClient.invalidateQueries({ queryKey: ["accounts"] });
    queryClient.invalidateQueries({ queryKey: ["favorites"] });
  };

  const handleExport = async () => {
    setExportError("");
    try {
      const blob = await exportBookings();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "riotinto-bookings.ics";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (e) {
      setExportError(
        e instanceof Error ? e.message : "Erro ao exportar calendário",
      );
    }
  };

  const handleBookFavorite = async (
    favorite: Parameters<typeof withAvailability>[0][number],
    weekOffset: number,
  ) => {
    navigate(`/schedule?week=${weekOffset}`, {
      state: {
        preselectedSlot: {
          courtId: favorite.courtId,
          dayOfWeek: favorite.dayOfWeek,
          time: favorite.time,
          accountId: favorite.accountId,
        },
      },
    });
  };

  const handleDeleteFavorite = async (id: string) => {
    await deleteFavorite(id);
  };

  const handleUpdateFavoriteName = async (id: string, name: string) => {
    await updateFavorite(id, { name });
  };

  const rawError = (schedule0.error ?? schedule1.error ?? favoritesQuery.error)
    ?.message;
  const error =
    exportError ||
    (rawError
      ? rawError === "No accounts configured"
        ? "Nenhuma conta configurada. Adiciona uma conta riotinto.pt para começar."
        : rawError
      : "");

  const favoriteList = withAvailability(favorites, weeks, accounts);

  const actionChip =
    "flex h-9 w-9 items-center justify-center rounded-md border border-ink/15 bg-cream text-ink/60 transition-[transform,background-color,color] duration-150 ease-snap hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-court/40 active:scale-[0.95] disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 px-5 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title="Dashboard"
        subtitle={
          bookingsPending
            ? "A carregar…"
            : bookings.length > 0
              ? `${bookings.length} reserva${bookings.length !== 1 ? "s" : ""} ativa${bookings.length !== 1 ? "s" : ""}`
              : "Sem reservas ativas"
        }
        actions={
          <>
            <button
              onClick={handleExport}
              disabled={isExporting || bookings.length === 0}
              className={actionChip}
              title="Exportar para calendário"
              type="button"
            >
              <CalendarExportIcon
                className={`h-4.5 w-4.5 ${isExporting ? "campo-pulse" : ""}`}
              />
            </button>
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className={actionChip}
              title="Atualizar"
              type="button"
            >
              <RefreshIcon
                className={`h-4.5 w-4.5 ${refreshing ? "animate-spin" : ""}`}
              />
            </button>
          </>
        }
      />

      {error && <ErrorAlert message={error} />}

      {/* Active bookings */}
      <section className="entrance space-y-3">
        <SectionHeading
          action={
            <Link
              to="/schedule"
              className="group flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-court transition-colors duration-150 ease-snap hover:text-court-deep"
            >
              Ver campos
              <ArrowRightIcon className="h-3.5 w-3.5 transition-transform duration-150 ease-snap group-hover:translate-x-0.5" />
            </Link>
          }
        >
          Reservas ativas
        </SectionHeading>

        <BookingsList
          bookings={bookings}
          loading={bookingsPending}
          emptyState={
            <EmptyState
              icon={<CalendarIcon className="h-5 w-5" />}
              title="Nenhuma reserva ativa"
              description="Não há reservas de campos para os próximos dias."
              action={
                <Link
                  to="/schedule"
                  className="inline-flex items-center gap-2 rounded-md bg-court px-4 py-2.5 text-[14px] font-semibold text-cream transition-[transform,background-color] duration-150 ease-snap hover:bg-court-deep active:scale-[0.98]"
                >
                  <PlusIcon className="h-4 w-4" />
                  Reservar campo
                </Link>
              }
            />
          }
        />

        {bookingsPending && (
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
        )}
      </section>

      {/* Favorites */}
      {favoritesQuery.isPending && (
        <section className="space-y-3" aria-hidden="true">
          <SectionHeading>Favoritos</SectionHeading>
          <div className="divide-y divide-ink/10 rounded-md border border-ink/10 bg-cream">
            {[1, 2].map((i) => (
              <div key={i} className="space-y-2.5 px-4 py-3.5">
                <div className="campo-skeleton h-3.5 w-44 rounded-sm" />
                <div className="campo-skeleton h-3 w-64 max-w-full rounded-sm" />
                <div className="flex gap-2 pt-1">
                  <div className="campo-skeleton h-5 w-28 rounded-sm" />
                  <div className="campo-skeleton h-5 w-24 rounded-sm" />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {!favoritesQuery.isPending && favorites.length === 0 && (
        <section className="entrance space-y-3">
          <SectionHeading>Favoritos</SectionHeading>
          <EmptyState
            icon={<StarIcon className="h-5 w-5" />}
            title="Sem favoritos"
            description="Guarda a estrela de um horário nos campos e ele aparece aqui, pronto a reservar num clique."
            action={
              <Link
                to="/schedule"
                className="inline-flex items-center gap-2 rounded-md bg-court px-4 py-2.5 text-[14px] font-semibold text-cream transition-[transform,background-color] duration-150 ease-snap hover:bg-court-deep active:scale-[0.98]"
              >
                Explorar campos
              </Link>
            }
          />
        </section>
      )}

      {!favoritesQuery.isPending && favorites.length > 0 && (
        <FavoritesSection
          favorites={favoriteList}
          accounts={accounts.map((a) => ({
            id: a.id,
            displayName: a.displayName,
          }))}
          onBookFavorite={handleBookFavorite}
          onDeleteFavorite={handleDeleteFavorite}
          onUpdateFavoriteName={handleUpdateFavoriteName}
          onOpenBulkBook={() => setShowBulkBookModal(true)}
        />
      )}

      {/* Bulk book */}
      {showBulkBookModal && (
        <BulkBookModal
          favorites={favoriteList}
          accounts={accounts}
          onClose={() => setShowBulkBookModal(false)}
          onSuccess={() => undefined}
        />
      )}

      {/* Accounts */}
      <section className="entrance entrance-2 space-y-3">
        <SectionHeading
          action={
            <Link
              to="/accounts"
              className="group flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-court transition-colors duration-150 ease-snap hover:text-court-deep"
            >
              Gerir
              <ArrowRightIcon className="h-3.5 w-3.5 transition-transform duration-150 ease-snap group-hover:translate-x-0.5" />
            </Link>
          }
        >
          Contas
        </SectionHeading>

        {accounts.length === 0 && !accountsPending ? (
          <EmptyState
            icon={<CalendarIcon className="h-5 w-5" />}
            title="Nenhuma conta configurada"
            description="Adiciona contas riotinto.pt para começar a reservar campos."
            action={
              <Link
                to="/accounts"
                className="inline-flex items-center gap-2 rounded-md bg-court px-4 py-2.5 text-[14px] font-semibold text-cream transition-[transform,background-color] duration-150 ease-snap hover:bg-court-deep active:scale-[0.98]"
              >
                <PlusIcon className="h-4 w-4" />
                Adicionar conta
              </Link>
            }
          />
        ) : (
          <AccountsStrip
            accounts={accounts}
            bookings={bookings}
            loading={accountsPending}
          />
        )}
      </section>
    </div>
  );
}
