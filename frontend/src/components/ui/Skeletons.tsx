// Shared skeleton components — Campo: quiet ink blocks that pulse.
// CourtGridSkeleton mirrors the real grid's anatomy (header, day
// header row, 10 time rows × 7 days, legend) so the page doesn't jump
// when the scrape lands.

export function AccountCardSkeleton() {
  return (
    <div className="flex items-center gap-3 border-b border-ink/10 px-4 py-3.5 last:border-b-0">
      <div className="campo-skeleton h-9 w-9 rounded-full" />
      <div className="flex-1 space-y-2">
        <div className="campo-skeleton h-3.5 w-2/3 rounded-sm" />
        <div className="campo-skeleton h-3 w-1/3 rounded-sm" />
      </div>
      <div className="campo-skeleton h-4 w-10 rounded-sm" />
    </div>
  );
}

export function BookingCardSkeleton() {
  return (
    <div className="flex items-center gap-4 border-b border-ink/10 px-4 py-4 last:border-b-0">
      <div className="campo-skeleton h-11 w-11 rounded-md" />
      <div className="flex-1 space-y-2">
        <div className="campo-skeleton h-3.5 w-1/3 rounded-sm" />
        <div className="campo-skeleton h-3 w-1/2 rounded-sm" />
      </div>
    </div>
  );
}

export function CourtGridSkeleton() {
  return (
    <div
      className="overflow-hidden rounded-md border border-ink/10 bg-cream"
      aria-hidden="true"
    >
      {/* Court header */}
      <div className="flex items-center justify-between border-b border-ink/10 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="campo-skeleton h-4 w-4 rounded-full" />
          <div className="campo-skeleton h-4 w-28 rounded-sm" />
        </div>
        <div className="campo-skeleton h-3 w-16 rounded-sm" />
      </div>

      {/* Grid body — same min-width + proportions as the real table */}
      <div className="overflow-x-auto">
        <div className="min-w-[520px]">
          {/* Day header row */}
          <div className="grid grid-cols-[3.5rem_repeat(7,1fr)] border-b border-ink/10">
            <div className="px-2 py-2.5" />
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <div key={d} className="space-y-1.5 px-1 py-2.5">
                <div className="campo-skeleton mx-auto h-3 w-8 rounded-sm" />
                <div className="campo-skeleton mx-auto h-3 w-10 rounded-sm" />
              </div>
            ))}
          </div>

          {/* Time rows */}
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((r) => (
            <div
              key={r}
              className="grid grid-cols-[3.5rem_repeat(7,1fr)] border-t border-ink/10 first:border-t-0"
            >
              <div className="flex items-center px-2 py-1.5">
                <div className="campo-skeleton h-3 w-8 rounded-sm" />
              </div>
              {[1, 2, 3, 4, 5, 6, 7].map((c) => (
                <div key={c} className="p-0.5">
                  <div className="campo-skeleton h-[38px] rounded-sm" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="flex gap-4 border-t border-ink/10 px-4 py-2.5">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="flex items-center gap-1.5">
            <div className="campo-skeleton h-3 w-3 rounded-sm" />
            <div className="campo-skeleton h-2.5 w-12 rounded-sm" />
          </div>
        ))}
      </div>
    </div>
  );
}
