// U50 dark/light switch (Lance, Dec 8). Light is the default; the choice is kept in this browser only (localStorage, no
// cookie, so static pages stay static). Blocked or unexpected storage means light. The landing page is always dark.
export type Theme = "light" | "dark";
export const THEME_STORAGE_KEY = "reroute.theme";
export const THEME_EVENT = "reroute:theme";

export function readTheme(storage: Pick<Storage, "getItem"> | null): Theme {
  try {
    return storage?.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function writeTheme(storage: Pick<Storage, "setItem"> | null, theme: Theme): void {
  try {
    storage?.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Not remembering is fine; the switch still works for this visit.
  }
}

// Put on <html>: the existing .dark tokens (globals.css) then apply to the whole app.
export function applyTheme(root: { classList: { add(c: string): void; remove(c: string): void }; setAttribute(k: string, v: string): void }, theme: Theme): void {
  if (theme === "dark") root.classList.add("dark");
  else root.classList.remove("dark");
  root.setAttribute("data-theme", theme);
}

// Runs in <head> before the first paint, so a saved dark choice never flashes light. Kept tiny and self-contained.
export const THEME_SCRIPT = `(function(){var t="light";try{if(localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})==="dark")t="dark"}catch(e){}var r=document.documentElement;if(t==="dark")r.classList.add("dark");else r.classList.remove("dark");r.setAttribute("data-theme",t)})();`;
