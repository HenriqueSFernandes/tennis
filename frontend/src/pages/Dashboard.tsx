import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { AccountsStrip } from "../components/dashboard/AccountsStrip";
import { BookingsList } from "../components/dashboard/BookingsList";
import { BulkBookModal } from "../components/BulkBookModal";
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
import { useDataCache } from "../DataCacheContext";
import { exportBookings as apiExportBookings } from "../features/bookings/api";
import {
  activeBookings,
  withAvailability,
  type ActiveBooking,
  type ScheduleWeek,
} from "../features/favorites/availability";
import {
  deleteFavorite as apiDeleteFavorite,
  getFavorites as apiGetFavorites,
  updateFavorite as apiUpdateFavorite,
} from "../features/favorites/api";
import type { AccountSummary, Favorite } from "../types";

// The scoresheet: active bookings as ledger rows, favorites with live
// week state, accounts with their status. All data flows through the
// availability module — the page only renders.

export function Dashboard() {
  const navigate = useNavigate();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { getSchedule, getAccounts, refresh, staleKeys } = useDataCache();
  const [bookings, setBookings] = useState<ActiveBooking[]>([]);
  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [schedules, setSchedules] = useState<ScheduleWeek[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [showBulkBookModal, setShowBulkBookModal] = useState(false);

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const [s0, s1, a, f] = await Promise.all([
        getSchedule(0),
        getSchedule(1),
        getAccounts(),
        apiGetFavorites(),
      ]);

      const weeks: ScheduleWeek[] = [
        { weekOffset: 0, courts: s0.courts },
        { weekOffset: 1, courts: s1.courts },
      ];

      setSchedules(weeks);
      setBookings(activeBookings(weeks, a));
      setAccounts(a);
      setFavorites(f);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Erro ao carregar dados";
      setError(
        msg === "No accounts configured"
          ? "Nenhuma conta configurada. Adiciona uma conta riotinto.pt para começar."
          : msg,
      );
    } finally {
      setLoading(false);
    }
  }

  const mountedRef = useRef(false);

  useEffect(() => {
    if (mountedRef.current) return;
    if (!isAuthenticated || authLoading) return;
    mountedRef.current = true;
    loadData();
  }, [loadData, isAuthenticated, authLoading]);

  const handleRefresh = async () => {
    setLoading(true);
    try {
      await refresh();
      await loadData();
    } catch {
      // errors handled inside loadData / DataCacheContext
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    setError("");
    try {
      const blob = await apiExportBookings();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "riotinto-bookings.ics";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao exportar calendário");
    } finally {
      setExporting(false);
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
    await apiDeleteFavorite(id);
    setFavorites(await apiGetFavorites());
  };

  const handleUpdateFavoriteName = async (id: string, name: string) => {
    await apiUpdateFavorite(id, { name });
    setFavorites(await apiGetFavorites());
  };

  const isDashboardStale =
    staleKeys.has("schedule:0") ||
    staleKeys.has("schedule:1") ||
    staleKeys.has("accounts");

  const favoriteList = withAvailability(favorites, schedules, accounts);

  const actionChip =
    "flex h-9 w-9 items-center justify-center rounded-md border border-ink/15 bg-cream text-ink/60 transition-[transform,background-color,color] duration-150 ease-snap hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-court/40 active:scale-[0.95] disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 px-5 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title="Dashboard"
        subtitle={
          loading
            ? "A carregar…"
            : bookings.length > 0
              ? `${bookings.length} reserva${bookings.length !== 1 ? "s" : ""} ativa${bookings.length !== 1 ? "s" : ""}`
              : "Sem reservas ativas"
        }
        actions={
          <>
            <button
              onClick={handleExport}
              disabled={exporting || bookings.length === 0}
              className={actionChip}
              title="Exportar para calendário"
              type="button"
            >
              <CalendarExportIcon
                className={`h-4.5 w-4.5 ${exporting ? "campo-pulse" : ""}`}
              />
            </button>
            <button
              onClick={handleRefresh}
              disabled={loading}
              className={`${actionChip} ${isDashboardStale && !loading ? "campo-pulse" : ""}`}
              title="Atualizar"
              type="button"
            >
              <RefreshIcon className="h-4.5 w-4.5" />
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
          loading={loading}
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

        {loading && (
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
      {loading && (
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

      {!loading && favorites.length === 0 && (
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

      {!loading && favorites.length > 0 && (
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
          onSuccess={() => {
            refresh();
            loadData();
          }}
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

        {accounts.length === 0 && !loading ? (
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
            loading={loading}
          />
        )}
      </section>
    </div>
  );
}
