import { Card } from "@/components/ui/card";
import { BackToWhatsNext, OffButton, PREVIEW_H1, PREVIEW_H2, PreviewBanner } from "@/components/PreviewParts";
import { BLANK, FLYER_DROP_LINE, type DraftRow } from "@/lib/previews";

// U45 Flyer Drop preview: a pasted flyer on one side, the Add Program fields a draft would fill on the other.
// Takes the flyer and rows as props so the real feature can pass a live draft later.
export function FlyerDropPreview({ flyer, rows }: { flyer: { title: string; text: string }; rows: DraftRow[] }) {
  return (
    <div className="flex flex-col gap-6">
      <PreviewBanner />
      <BackToWhatsNext />
      <header className="flex flex-col gap-2">
        <h1 className={PREVIEW_H1}>Flyer Drop</h1>
        <p className="text-lg">{FLYER_DROP_LINE}</p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <section data-sample-flyer aria-labelledby="flyer-pasted" className="flex flex-col gap-3">
          <h2 id="flyer-pasted" className={PREVIEW_H2}>Pasted flyer</h2>
          <Card className="flex flex-col gap-3 border-2 border-dashed border-edge">
            <span className="w-fit rounded-full border bg-muted px-3 py-0.5 text-sm font-semibold text-foreground">
              Sample data: a made-up flyer
            </span>
            <p className="font-heading text-xl font-bold">{flyer.title}</p>
            <p className="whitespace-pre-line break-words text-foreground/85">{flyer.text.split("\n").slice(1).join("\n")}</p>
          </Card>
          <OffButton>Draft the listing</OffButton>
        </section>

        <section data-draft-fields aria-labelledby="flyer-draft" className="flex flex-col gap-3">
          <h2 id="flyer-draft" className={PREVIEW_H2}>What the draft fills in</h2>
          <p className="text-sm text-muted-foreground">
            An example typed in for this preview, not made by AI. These are the Add Program fields. Anything the flyer
            doesn&apos;t say stays blank.
          </p>
          <Card>
            <dl className="flex flex-col gap-3">
              {rows.map((r) => (
                <div key={r.key} className="flex flex-col gap-0.5 border-b pb-3 last:border-b-0 last:pb-0">
                  <dt className="text-sm font-semibold">{r.label}</dt>
                  <dd className={r.value === null ? "text-muted-foreground italic" : "break-words"}>{r.value ?? BLANK}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <OffButton>Send to a navigator</OffButton>
          <p className="text-sm text-muted-foreground">
            A navigator checks every draft before anyone sees it. A new program has no reports, so it shows &ldquo;Not
            enough reports yet.&rdquo;
          </p>
        </section>
      </div>
    </div>
  );
}
