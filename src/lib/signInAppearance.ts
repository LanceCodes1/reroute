// U42: Clerk's sign-in box dressed in Reroute's light palette (docs/design/DESIGN-SYSTEM.md). Colors only, no ids or domains,
// so it looks the same on Clerk Development and Production keys. Clerk's own footer ("Secured by Clerk") stays.

export const SIGN_IN_INTRO = "Sign in for live answers from Ari. You can browse and compare without an account.";

export const SIGN_IN_COLORS = {
  action: "#FFBF47", // Signal Amber: primary button fill, dark label only
  actionLabel: "#101820",
  text: "#101820",
  supporting: "#5F6B76",
  surface: "#FFFFFF",
  edge: "#5F6B76", // 3:1 input edge
  link: "#995000", // Burnt Amber: links on light (amber text would fail contrast)
  error: "#B3261E",
  focus: "#101820",
} as const;

type SignInColors = { [K in keyof typeof SIGN_IN_COLORS]: string };

// U50: the same sign-in box in both modes, built from one palette. Clerk's own footer ("Secured by Clerk") stays.
function appearanceFor(C: SignInColors) {
  const FOCUS = { outline: `3px solid ${C.focus}`, outlineOffset: "2px", boxShadow: "none" };
  // Clerk draws control borders as a shadow, so the 3:1 edge is set there.
  const EDGE = `0 0 0 1px ${C.edge}`;
  return {
  // Radar sweep (Dec 14, Lance): hide Clerk's "Development mode" badge. Cosmetic only; keys and auth are unchanged.
  layout: { unsafe_disableDevelopmentModeWarnings: true },
  variables: {
    colorPrimary: C.action,
    colorPrimaryForeground: C.actionLabel,
    colorForeground: C.text,
    colorMutedForeground: C.supporting,
    colorBackground: C.surface,
    colorInput: C.surface,
    colorInputForeground: C.text,
    colorDanger: C.error,
    colorRing: C.focus,
    colorNeutral: C.text,
    fontFamily: "var(--font-sans)",
    fontFamilyButtons: "var(--font-sans)",
    fontSize: "1rem",
    borderRadius: "1rem",
  },
  elements: {
    rootBox: { width: "100%" },
    cardBox: { width: "100%", maxWidth: "100%", borderRadius: "20px", boxShadow: "var(--shadow-card)" },
    headerTitle: { fontFamily: "var(--font-heading)", fontWeight: 700, fontSize: "1.375rem" },
    formFieldLabel: { fontSize: "0.9375rem", fontWeight: 600, color: C.text },
    formFieldInput: { minHeight: "48px", fontSize: "1rem", boxShadow: EDGE, "&:focus": FOCUS },
    formButtonPrimary: {
      minHeight: "52px",
      fontSize: "1rem",
      fontWeight: 600,
      color: C.actionLabel,
      backgroundColor: C.action,
      boxShadow: "var(--shadow-button)",
      "&:focus-visible": FOCUS,
    },
    socialButtonsBlockButton: { minHeight: "48px", boxShadow: EDGE, "&:focus-visible": FOCUS },
    footerActionLink: { color: C.link, fontWeight: 600, textDecoration: "underline", "&:focus-visible": FOCUS },
    formFieldAction: { color: C.link },
    identityPreviewEditButton: { color: C.link },
    formResendCodeLink: { color: C.link },
  },
};
}

// U50 dark mode: the existing .dark tokens (Deep Slate box, Canvas text, Signal Amber links and focus). AA checked in tests.
export const SIGN_IN_COLORS_DARK: SignInColors = {
  action: "#FFBF47",
  actionLabel: "#101820",
  text: "#F6F5F0",
  supporting: "#8D9AA4",
  surface: "#202D38",
  edge: "#8D9AA4",
  link: "#FFBF47",
  error: "#FF8A80",
  focus: "#FFBF47",
};

export const SIGN_IN_APPEARANCE = appearanceFor(SIGN_IN_COLORS);
export const SIGN_IN_APPEARANCE_DARK = appearanceFor(SIGN_IN_COLORS_DARK);
