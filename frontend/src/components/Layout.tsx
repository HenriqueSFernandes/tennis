import { useEffect, useRef } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { BallMark } from "./ui/BallMark";
import {
  CalendarIcon,
  HomeIcon,
  LogoutIcon,
  UserGroupIcon,
  UserIcon,
  UsersIcon,
} from "./ui";
import { ThemeToggle } from "./ui/ThemeToggle";

// The club ledger shell: a slim editorial rail on desktop (mono index,
// hairline structure, the ball as the active mark) and a floating bar on
// mobile. Content renders in the paper field between them.

const NAV_ITEMS = [
  { path: "/dashboard", label: "Dashboard", icon: HomeIcon },
  { path: "/schedule", label: "Campos", icon: CalendarIcon },
  { path: "/friends", label: "Amigos", icon: UsersIcon },
  { path: "/accounts", label: "Contas", icon: UserGroupIcon },
  { path: "/profile", label: "Perfil", icon: UserIcon },
] as const;

function navIndex(pathname: string): number {
  let best = -1;
  let bestLen = -1;
  NAV_ITEMS.forEach((item, i) => {
    if (
      (pathname === item.path || pathname.startsWith(`${item.path}/`)) &&
      item.path.length > bestLen
    ) {
      best = i;
      bestLen = item.path.length;
    }
  });
  return best === -1 ? 0 : best;
}

function isActivePath(pathname: string, itemPath: string): boolean {
  return pathname === itemPath || pathname.startsWith(`${itemPath}/`);
}

function initials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function Layout() {
  const { signOut, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  // Page transition direction from nav order (mobile slide, desktop rise).
  const currentIndex = navIndex(location.pathname);
  const prevIndexRef = useRef(currentIndex);
  const direction =
    currentIndex > prevIndexRef.current
      ? 1
      : currentIndex < prevIndexRef.current
        ? -1
        : 0;
  useEffect(() => {
    prevIndexRef.current = currentIndex;
  }, [currentIndex]);

  const handleSignOut = async () => {
    await signOut();
  };

  return (
    <div className="flex min-h-dvh bg-paper text-ink">
      {/* Theme chip — top-right, avatar-sized. Only from xl: between lg
          and xl the content column reaches the viewport edge and would
          collide with the page action chips. */}
      <div className="fixed top-6 right-6 z-40 hidden xl:block">
        <ThemeToggle className="h-8 w-8" />
      </div>
      {/* ── Rail (desktop) ─────────────────────────────────────────── */}
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-ink/10 bg-cream lg:flex">
        <button
          type="button"
          onClick={() => navigate("/dashboard")}
          className="flex items-center gap-2.5 border-b border-ink/10 px-5 py-5 text-left"
        >
          <span className="inline-block h-7 w-7">
            <BallMark className="h-full w-full" />
          </span>
          <span className="text-sm font-black uppercase tracking-tight [font-stretch:125%]">
            Rio
            <br />
            Tinto
          </span>
        </button>

        <nav className="flex-1 px-3 py-5">
          {NAV_ITEMS.map((item) => {
            const active = isActivePath(location.pathname, item.path);
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={`group flex items-center gap-3 rounded-md px-3 py-2.5 font-mono text-[12px] uppercase tracking-[0.12em] transition-colors duration-150 ease-snap hover:bg-ink/5 ${
                  active ? "text-ink" : "text-ink/50 hover:text-ink/80"
                }`}
              >
                <span className="flex h-4 w-4 items-center justify-center">
                  <item.icon
                    className={`h-4 w-4 transition-opacity duration-150 ease-snap ${
                      active
                        ? "opacity-100"
                        : "opacity-0 group-hover:opacity-40"
                    }`}
                  />
                </span>
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        {/* Rail footer: theme (lg–xl only), then profile + sign out on
            one row — sign out sits to the right of the name. */}
        <div className="border-t border-ink/10 px-5 py-4">
          <div className="mb-3 xl:hidden">
            <ThemeToggle className="h-8 w-8" />
          </div>
          <div className="flex items-center gap-1">
            {user && (
              <button
                type="button"
                onClick={() => navigate("/profile")}
                className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-1 py-1.5 text-left transition-colors duration-150 ease-snap hover:bg-ink/5"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-ink/15 bg-field font-mono text-[11px] font-medium">
                  {initials(user.name)}
                </span>
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
                  {user.name}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              title="Sair"
              aria-label="Sair"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink/50 transition-colors duration-150 ease-snap hover:text-alert-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-court/40 active:scale-[0.97]"
            >
              <LogoutIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* ── Content field ─────────────────────────────────────────── */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top strip */}
        <header className="sticky top-0 z-40 flex items-center justify-between border-b border-ink/10 bg-cream/90 px-4 py-3 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="flex items-center gap-2"
          >
            <span className="inline-block h-5 w-5">
              <BallMark className="h-full w-full" />
            </span>
            <span className="text-xs font-black uppercase tracking-tight [font-stretch:125%]">
              Rio Tinto
            </span>
          </button>
          <div className="flex items-center gap-2">
            <ThemeToggle className="h-8 w-8" />
            {user && (
              <button
                type="button"
                onClick={() => navigate("/profile")}
                aria-label="Perfil"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-ink/15 bg-field font-mono text-[10px] font-medium transition-transform duration-150 ease-snap active:scale-[0.97]"
              >
                {initials(user.name)}
              </button>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sair"
              className="flex h-8 w-8 items-center justify-center rounded-md text-ink/50 transition-colors duration-150 ease-snap hover:text-alert-text"
            >
              <LogoutIcon className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 pb-20 lg:pb-0">
          <div
            key={location.pathname}
            className={
              direction > 0
                ? "page-slide-next"
                : direction < 0
                  ? "page-slide-prev"
                  : "page-enter"
            }
          >
            <Outlet />
          </div>
        </main>
      </div>

      {/* ── Bottom bar (mobile) ────────────────────────────────────── */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-cream/90 backdrop-blur-md lg:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const active = isActivePath(location.pathname, item.path);
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className="flex flex-col items-center gap-1 py-2.5 transition-transform duration-150 ease-snap active:scale-[0.97]"
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center transition-colors duration-150 ease-snap ${
                    active ? "text-court" : "text-ink/45"
                  }`}
                >
                  <item.icon className="h-5 w-5" />
                </span>
                <span
                  className={`font-mono text-[10px] uppercase tracking-[0.1em] transition-colors duration-150 ease-snap ${
                    active ? "text-ink" : "text-ink/45"
                  }`}
                >
                  {item.label}
                </span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
