import { useState } from "react";
import { DAY_NAMES } from "../core/utils";
import type { Favorite, FavoriteWithAvailability } from "../types";
import { SectionHeading, TrashIcon } from "./ui";
import { ArrowRightIcon } from "./ui";

// Favorites as ledger rows: a state mark per week, the slot in the meta
// voice, inline name editing, and booking actions only when a week is
// actually free. Same contract as before.

interface FavoritesSectionProps {
  favorites: FavoriteWithAvailability[];
  accounts: { id: string; displayName: string }[];
  onBookFavorite: (
    favorite: FavoriteWithAvailability,
    weekOffset: number,
  ) => void;
  onDeleteFavorite: (id: string) => void;
  onUpdateFavoriteName: (id: string, name: string) => void;
  onOpenBulkBook?: () => void;
}

function autoName(fav: Favorite): string {
  return `Campo ${fav.courtId} — ${DAY_NAMES[fav.dayOfWeek]} ${fav.time}`;
}

function weekMark(week: FavoriteWithAvailability["thisWeek"]): {
  dot: string;
  label: string;
} {
  if (week.isPast) return { dot: "bg-ink/15", label: "Já passou" };
  if (week.isOurBooking) return { dot: "bg-optic", label: "Já reservado" };
  if (week.isAvailable) return { dot: "bg-court", label: "Livre" };
  return { dot: "bg-alert-text/60", label: "Ocupado" };
}

export function FavoritesSection({
  favorites,
  accounts,
  onBookFavorite,
  onDeleteFavorite,
  onUpdateFavoriteName,
  onOpenBulkBook,
}: FavoritesSectionProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  if (favorites.length === 0) return null;

  const accountName = (accountId: string) =>
    accounts.find((a) => a.id === accountId)?.displayName ?? "?";

  return (
    <section className="space-y-3">
      <SectionHeading
        action={
          onOpenBulkBook ? (
            <button
              onClick={onOpenBulkBook}
              type="button"
              className="group flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-court transition-colors duration-150 ease-snap hover:text-court-deep"
            >
              Reservar em massa
              <ArrowRightIcon className="h-3.5 w-3.5 transition-transform duration-150 ease-snap group-hover:translate-x-0.5" />
            </button>
          ) : undefined
        }
      >
        Favoritos
      </SectionHeading>

      <div className="divide-y divide-ink/10 rounded-md border border-ink/10 bg-cream">
        {favorites.map((fav, i) => {
          const isEditing = editingId === fav.id;
          const thisMark = weekMark(fav.thisWeek);
          const nextMark = weekMark(fav.nextWeek);

          return (
            <div
              key={fav.id}
              className="entrance px-4 py-3.5"
              style={{ animationDelay: `${Math.min(i, 6) * 40}ms` }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  {isEditing ? (
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          onUpdateFavoriteName(
                            fav.id,
                            editName || autoName(fav),
                          );
                          setEditingId(null);
                        }
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      onBlur={() => {
                        onUpdateFavoriteName(fav.id, editName || autoName(fav));
                        setEditingId(null);
                      }}
                      autoFocus
                      className="w-full rounded-sm border-b border-court bg-transparent text-[14px] font-semibold outline-none"
                    />
                  ) : (
                    <button
                      onClick={() => {
                        setEditingId(fav.id);
                        setEditName(fav.name ?? autoName(fav));
                      }}
                      className="block max-w-full truncate text-left text-[14px] font-semibold transition-colors duration-150 ease-snap hover:text-court"
                      title="Clicar para editar nome"
                      type="button"
                    >
                      {fav.name ?? autoName(fav)}
                    </button>
                  )}
                  <p className="mt-0.5 truncate font-mono text-[11px] uppercase tracking-[0.08em] text-ink/50">
                    Campo {fav.courtId} · {DAY_NAMES[fav.dayOfWeek]} ·{" "}
                    {fav.time} · {accountName(fav.accountId)}
                  </p>
                </div>

                <button
                  onClick={() => onDeleteFavorite(fav.id)}
                  className="shrink-0 rounded p-1 text-ink/40 transition-colors duration-150 ease-snap hover:bg-alert-surface hover:text-alert-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-court/40"
                  title="Remover dos favoritos"
                  type="button"
                >
                  <TrashIcon className="h-4 w-4" />
                </button>
              </div>

              {/* Week states + booking actions */}
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {(
                  [
                    {
                      label: "Esta semana",
                      week: fav.thisWeek,
                      mark: thisMark,
                      offset: 0,
                    },
                    {
                      label: "Próxima",
                      week: fav.nextWeek,
                      mark: nextMark,
                      offset: 1,
                    },
                  ] as const
                ).map(({ label, week, mark, offset }) =>
                  week.isAvailable && !week.isPast ? (
                    <button
                      key={label}
                      onClick={() => onBookFavorite(fav, offset)}
                      className="flex items-center gap-1.5 rounded-sm border border-court/30 bg-court/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-court transition-colors duration-150 ease-snap hover:bg-court/20 active:scale-[0.97]"
                      type="button"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-court" />
                      Reservar · {label}
                    </button>
                  ) : (
                    <span
                      key={label}
                      className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-ink/45"
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${mark.dot}`}
                      />
                      {label}: {mark.label}
                    </span>
                  ),
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
