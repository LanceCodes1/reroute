// Send a flyer (Lance, Dec 15): what happens after Ari's draft fills the form. The page glides to Program name (a jump
// under Reduce Motion), one polite line says so, and filled fields stand out from empty ones. Focus never moves.
export const FILLED_LINE = "Ari filled these from the flyer. Check them before you send.";

export const fillScrollBehavior = (reduceMotion: boolean): ScrollBehavior => (reduceMotion ? "instant" : "smooth");

// Menus always have a value, so their "nothing picked" choice counts as empty.
const EMPTY_CHOICE: Record<string, string> = { payType: "not_specified", conditionsStatus: "unknown" };
export function isFilledField(key: string, value: string | null | undefined): boolean {
  const v = typeof value === "string" ? value.trim() : "";
  return v !== "" && v !== EMPTY_CHOICE[key];
}

// Filled: darker border, soft shadow, faint tint (--filled), medium weight. The empty border (--input) is never touched.
export const FILLED_FIELD = "data-[ari-filled]:border-foreground data-[ari-filled]:shadow-sm data-[ari-filled]:bg-filled! data-[ari-filled]:font-medium";
