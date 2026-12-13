import { useCallback, useState } from "react";

// Theme state shared by the Campo surfaces. The `.dark` class lives on
// <html> (set pre-paint in index.html); tokens flip in index.css.

const THEME_KEY = "rio-tinto-theme";

export type Theme = "light" | "dark";

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.classList.contains("dark") ? "dark" : "light",
  );

  const toggle = useCallback(() => {
    setTheme((prev) => {
      const next: Theme = prev === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        // Private mode / storage disabled — theme just won't persist.
      }
      return next;
    });
  }, []);

  return { theme, toggle };
}
