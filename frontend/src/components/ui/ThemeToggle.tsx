import { useTheme } from "../../hooks/useTheme";

function SunIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M12 3v1.5M12 19.5V21M4.219 4.219l1.061 1.061M18.72 18.72l1.06 1.06M3 12h1.5M19.5 12H21M4.219 19.781l1.06-1.06M18.72 5.28l1.061-1.061M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z"
      />
    </svg>
  );
}

function MoonIcon({ className }: { className?: string }) {
  return (
    // The moon path touches y=24 on a 24-unit grid; the padded viewBox
    // keeps its stroke from being clipped at the bottom.
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="-1.5 -1.5 27 27"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M21.752 15.002A9.718 9.718 0 0118 15.75 9.75 9.75 0 018.25 6c0-1.33.266-2.604.75-3.773-4.79 1.472-8.25 5.927-8.25 11.273A11.25 11.25 0 0012 24c5.385 0 9.876-3.864 10.752-8.998z"
      />
    </svg>
  );
}

// Light/dark switch in the Campo voice: hairline border, cream chip, press
// scale. Shows the mode you'd switch TO (moon in light, sun in dark).

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggle } = useTheme();

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={
        theme === "dark" ? "Mudar para tema claro" : "Mudar para tema escuro"
      }
      className={
        "glass-chip flex items-center justify-center rounded-full text-ink/70 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-court/40 " +
        (className ?? "")
      }
    >
      {theme === "dark" ? (
        <SunIcon className="h-4.5 w-4.5" />
      ) : (
        <MoonIcon className="h-4.5 w-4.5" />
      )}
    </button>
  );
}
