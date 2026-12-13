import { BallMark } from "./BallMark";

// Full-viewport loader shown while the auth session resolves. The ball
// bounces in place — continuous motion as state indication, with a rest
// beat so the loop doesn't strobe. Reduced motion: opacity pulse.

export function LoadingScreen() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-paper">
      <span className="ball-loading inline-block h-6 w-6">
        <BallMark className="h-full w-full" />
      </span>
      <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.14em] text-ink/60">
        A carregar…
      </p>
    </div>
  );
}
