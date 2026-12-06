// Shared motion timing (seconds). Reroute 2.0 rules: docs/design/motion.md and DESIGN-SYSTEM.md section 7.
// Transform and opacity only. Reduce Motion: fade or instant. No loops, no parallax, no animated money counters.
export const DURATION = {
  fast: 0.14, // button hover and press (100 to 160 ms)
  page: 0.2, // page transitions (180 to 220 ms)
  route: 1.0, // landing route animation, once (900 to 1,200 ms)
  chart: 0.5, // Path Builder chart reveal (400 to 600 ms)
  status: 0.2, // Ari status changes (150 to 250 ms)
  hero: 0.8, // legacy landing headline rise; Lane A's landing facelift replaces it
};

// The most a page may move while it enters.
export const PAGE_OFFSET_PX = 6;

// Ease-out curve: fast start, gentle landing.
export const EASE_OUT = [0.16, 1, 0.3, 1] as const;
