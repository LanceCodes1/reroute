// Shared motion timing (seconds). Keep animations short and purposeful; see docs/design/motion.md.
export const DURATION = {
  fast: 0.15, // tap and hover feedback
  base: 0.25, // panels and page changes
  hero: 0.8, // landing hero and evidence reveal; never longer
};

// Ease-out curve: fast start, gentle landing.
export const EASE_OUT = [0.16, 1, 0.3, 1] as const;
