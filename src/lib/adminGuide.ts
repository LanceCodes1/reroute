// U51: the admin "How this works" guide is open the first time, and stays closed once an admin closes it (this browser
// only). Missing, unknown or blocked storage means open.
export const ADMIN_GUIDE_KEY = "reroute.adminGuide";

type Readable = { getItem: (k: string) => string | null } | null;
type Writable = { setItem: (k: string, v: string) => void } | null;

export function readGuideOpen(storage: Readable): boolean {
  try {
    return storage?.getItem(ADMIN_GUIDE_KEY) !== "closed";
  } catch {
    return true;
  }
}

export function writeGuideOpen(storage: Writable, open: boolean): void {
  try {
    storage?.setItem(ADMIN_GUIDE_KEY, open ? "open" : "closed");
  } catch {
    // Blocked storage: the guide still opens and closes for this visit.
  }
}
