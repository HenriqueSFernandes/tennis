// Shared skeleton components — Campo: quiet ink pulses, no chrome.

export function AccountCardSkeleton() {
  return (
    <div className="flex items-center gap-3 border-b border-ink/10 px-4 py-3.5 last:border-b-0">
      <div className="campo-pulse h-9 w-9 rounded-full" />
      <div className="flex-1 space-y-2">
        <div className="campo-pulse h-3.5 w-2/3 rounded-sm" />
        <div className="campo-pulse h-3 w-1/3 rounded-sm" />
      </div>
      <div className="campo-pulse h-4 w-10 rounded-sm" />
    </div>
  );
}

export function BookingCardSkeleton() {
  return (
    <div className="flex items-center gap-4 border-b border-ink/10 px-4 py-4 last:border-b-0">
      <div className="campo-pulse h-11 w-11 rounded-md" />
      <div className="flex-1 space-y-2">
        <div className="campo-pulse h-3.5 w-1/3 rounded-sm" />
        <div className="campo-pulse h-3 w-1/2 rounded-sm" />
      </div>
    </div>
  );
}

export function CourtGridSkeleton() {
  return (
    <div className="overflow-hidden rounded-md border border-ink/10">
      <div className="border-b border-ink/10 px-4 py-4">
        <div className="campo-pulse h-4 w-1/4 rounded-sm" />
      </div>
      <div className="space-y-3 px-4 py-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="flex gap-2">
            <div className="campo-pulse h-7 w-12 rounded-sm" />
            {[1, 2, 3, 4, 5, 6, 7].map((j) => (
              <div key={j} className="campo-pulse h-7 flex-1 rounded-sm" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
