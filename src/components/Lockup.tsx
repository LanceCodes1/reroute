import { BrandMarkPaths } from "@/components/BrandMarkPaths";

// Brand kit v1 (Dec 9): the R mark sized to the wordmark's cap height, then "e" + "route" in Poppins Bold.
// dark = for midnight surfaces (cream "e", amber "route"); light = for cream/white surfaces (navy "e", gold "route").
// Both headers and the sidebar are midnight in both themes (U50), so today only "dark" is shown. Colors come from the kit.
export const LOCKUP_COLORS = {
  dark: { mark: "#F5F1E8", e: "#F5F1E8", route: "#FFBF47" },
  light: { mark: "#08132B", e: "#08132B", route: "#C47A00" },
} as const;
const DASH_AMBER = "#FFBF47"; // the road dashes stay amber in both versions (as in the kit's SVGs)

export function Lockup({ tone, className = "" }: { tone: "dark" | "light"; className?: string }) {
  const c = LOCKUP_COLORS[tone];
  return (
    // aria-hidden: the Home link carries the name "Reroute home"; this is only the picture of it.
    <span
      aria-hidden
      data-lockup={tone}
      className={`brand-lockup inline-flex items-center gap-[0.05em] font-wordmark text-[23px] leading-none font-bold ${className}`}
    >
      {/* 0.7em is Poppins' cap height, so the mark is as tall as the capitals. */}
      {/* mr: spaced by the ink, not the box. The R's bowl sits high and its leg sweeps away, so the box gap read as a hole;
          pulling the mark in by 0.087em makes the closest R-to-e clearance equal the e-to-r one (measured in the e2e spec). */}
      <svg viewBox="734 672 596 708" className="mr-[-0.087em] h-[0.7em] w-auto shrink-0" focusable="false">
        <BrandMarkPaths cream={c.mark} amber={DASH_AMBER} />
      </svg>
      <span data-lockup-text className="tracking-tight">
        <span data-lockup-e style={{ color: c.e }}>e</span>
        <span data-lockup-route style={{ color: c.route }}>route</span>
      </span>
    </span>
  );
}
