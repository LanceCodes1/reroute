"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { THEME_EVENT, applyTheme, writeTheme, type Theme } from "@/lib/theme";

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
function subscribe(notify: () => void) {
  window.addEventListener(THEME_EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(THEME_EVENT, notify);
    window.removeEventListener("storage", notify);
  };
}
// The truth is the class on <html> (set before paint by THEME_SCRIPT), so it also works when storage is blocked.
const current = (): Theme => (document.documentElement.classList.contains("dark") ? "dark" : "light");

// The current theme for client components (light on the server and in the first render).
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, current, () => "light");
}

// U50: one sun/moon button in the app's top bar, 44 px. Its name says what it does ("Dark mode" / "Light mode").
export function ThemeToggle({ className = "" }: { className?: string }) {
  const theme = useTheme();
  const next: Theme = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => {
        applyTheme(document.documentElement, next);
        writeTheme(storage(), next);
        window.dispatchEvent(new Event(THEME_EVENT));
      }}
      className={`inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-foreground hover:bg-muted ${className}`}
    >
      {theme === "dark" ? <Sun aria-hidden className="size-5" /> : <Moon aria-hidden className="size-5" />}
      <span className="sr-only">{theme === "dark" ? "Light mode" : "Dark mode"}</span>
    </button>
  );
}
