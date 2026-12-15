import { Card } from "@/components/ui/card";
import { BackToWhatsNext, OffButton, PREVIEW_H1, PREVIEW_H2, PreviewBanner } from "@/components/PreviewParts";
import { SEED_PROGRAMS } from "@/data/seedData";
import {
  COMING_SOON_BANNER,
  LESSONS_FROM_HOME,
  NEVER_SHARED_ITEMS,
  RELEASE_PLAN_STEPS,
  SHARED_ITEMS,
  SHARED_ROUTE_STOPS,
} from "@/lib/previews";

// a-coming-soon (Lance, Dec 14): the My Route preview's header (banner, way back, title, line).
// a-coming-soon-2 (Lance, Dec 15): below it, a non-working sample of the feature in My Route's look, and one off button.
export function ComingSoonPreview({ title, line, children }: { title: string; line: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      <PreviewBanner text={COMING_SOON_BANNER} />
      <BackToWhatsNext />
      <header className="flex flex-col gap-2">
        <h1 className={PREVIEW_H1}>{title}</h1>
        <p className="text-lg">{line}</p>
      </header>
      {children}
    </div>
  );
}

const PILL = "w-fit rounded-full border bg-muted px-3 py-0.5 text-sm font-semibold text-foreground";
const CARD_H2 = "font-heading text-lg leading-6 font-bold md:text-xl md:leading-7";
const NUMBERED = "flex size-7 shrink-0 items-center justify-center rounded-full border text-sm font-semibold";

export function RerouteInsideSample() {
  return (
    <>
      <Card className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <span className={PILL}>Sample plan</span>
          <h2 className={CARD_H2}>My release plan</h2>
        </div>
        <ol data-release-plan className="flex flex-col gap-3">
          {RELEASE_PLAN_STEPS.map((step, i) => (
            <li key={step} className="flex items-center gap-3">
              <span aria-hidden className={NUMBERED}>{i + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </Card>

      <section aria-labelledby="lessons-home" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <span className={PILL}>Sample tips</span>
          <h2 id="lessons-home" className={PREVIEW_H2}>Lessons from people already home</h2>
        </div>
        <ul data-lessons className="flex flex-col gap-3">
          {LESSONS_FROM_HOME.map((tip) => (
            <Card as="li" key={tip}>
              {tip}
            </Card>
          ))}
        </ul>
      </section>

      <OffButton ariaOnly>Start my plan (coming soon)</OffButton>
    </>
  );
}

export function RouteSharingSample() {
  const stops = SHARED_ROUTE_STOPS.map((s) => ({ ...s, name: SEED_PROGRAMS.find((p) => p.id === s.id)?.name ?? "Unknown program" }));
  return (
    <>
      <Card className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <span className={PILL}>Sample shared route</span>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className={CARD_H2}>Home 9 months</h2>
            <span className="text-sm font-semibold">Navigator approved ✓</span>
          </div>
        </div>
        <ol data-shared-stops className="flex flex-col gap-3">
          {stops.map((s, i) => (
            <li key={s.id} className="flex items-center gap-3">
              <span aria-hidden className={NUMBERED}>{i + 1}</span>
              <span className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4 sm:flex-1">
                <span>{s.name}</span>
                <span className="text-sm text-muted-foreground">{s.months}</span>
              </span>
            </li>
          ))}
        </ol>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        <Card as="section" aria-labelledby="whats-shared" className="flex flex-col gap-2">
          <h2 id="whats-shared" className={CARD_H2}>What&apos;s shared</h2>
          <ul data-shared-list className="flex list-disc flex-col gap-1 pl-5">
            {SHARED_ITEMS.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </Card>
        <Card as="section" aria-labelledby="never-shared" className="flex flex-col gap-2">
          <h2 id="never-shared" className={CARD_H2}>Never shared</h2>
          <ul data-never-shared className="flex list-disc flex-col gap-1 pl-5">
            {NEVER_SHARED_ITEMS.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </Card>
      </div>

      <OffButton ariaOnly>Share my route (coming soon)</OffButton>
    </>
  );
}
