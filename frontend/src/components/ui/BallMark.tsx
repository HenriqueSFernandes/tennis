// The optic ball with its seam — the app's identity mark. The fill is
// optic yellow in both themes; the seam stays the light-mode ink so the
// ball always reads as the same physical object.

export function BallMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="var(--color-optic)" />
      <path
        d="M2.2 9.4C6 10.4 8.6 13.4 9.2 21.6M21.8 14.6C18 13.6 15.4 10.6 14.8 2.4"
        stroke="#1c2419"
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.75"
      />
    </svg>
  );
}
