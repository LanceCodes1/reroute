// Lance, Dec 11 (b-chart-read): a slim "How to read this" link that opens three steps. A native popover: Escape, a tap
// outside, or Close hides it, and focus goes back to the link. No script, no motion. The link's text stays small: 44 px
// tall on phones (its own line), an invisible 44 px tap area on wider screens (it shares the label's row).
export function ChartHowTo() {
  return (
    <>
      <button
        type="button"
        popoverTarget="chart-how-to"
        className="relative inline-flex min-h-11 cursor-pointer items-center rounded-sm text-sm md:min-h-0 font-semibold text-primary underline underline-offset-4 after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 after:content-['']"
      >
        How to read this
      </button>
      <div
        id="chart-how-to"
        popover="auto"
        role="dialog"
        aria-labelledby="chart-how-to-title"
        className="m-auto h-fit w-[min(calc(100vw-2rem),26rem)] rounded-[16px] border bg-popover p-5 text-popover-foreground shadow-lg backdrop:bg-black/30"
      >
        <h2 id="chart-how-to-title" className="font-heading text-lg leading-tight font-bold">
          How to read this chart
        </h2>
        <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-base">
          <li>Each line is one program&apos;s projected pay per month. The shaded band around it runs from low to high.</li>
          <li>Read left to right: Months 1 to 12 of Year 1, then Years 2, 3 and 5. Stripes mean that month&apos;s pay isn&apos;t known (not $0).</li>
          <li>Markers on the Stops row show where people stopped. Hover over or tap one to see how many.</li>
        </ol>
        <button
          type="button"
          popoverTarget="chart-how-to"
          popoverTargetAction="hide"
          className="mt-4 min-h-11 rounded-[12px] border border-edge px-4 font-semibold"
        >
          Close
        </button>
      </div>
    </>
  );
}
