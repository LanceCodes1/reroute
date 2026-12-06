import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { EXAMPLE_COMPARE_HREF } from "@/lib/siteLinks";

// Every line of copy below is a [LANCE: …] placeholder; Lance writes the words. The Sample data label is the site-wide one.
export const ABOUT_SECTIONS = ["why", "who", "how", "isnt", "numbers", "ari", "made", "next"] as const;

const H2 = "font-heading text-xl font-semibold text-primary";
const BODY = "text-foreground/85";

export function AboutView() {
  return (
    <div className="flex flex-col gap-8">
      <p className="w-fit rounded-lg border bg-card px-4 py-2 text-sm text-muted-foreground">
        Sample data, not real opportunities.
      </p>

      <header className="flex flex-col gap-3">
        <h1 className="font-heading text-3xl font-semibold text-primary">[LANCE: page title]</h1>
        <p className="text-lg">[LANCE: one-sentence intro]</p>
      </header>

      <section data-section="why" aria-labelledby="about-why" className="flex flex-col gap-2">
        <h2 id="about-why" className={H2}>[LANCE: heading, why I built this]</h2>
        <p className={BODY}>[LANCE: why I built this, 2–3 sentences]</p>
      </section>

      <section data-section="who" aria-labelledby="about-who" className="flex flex-col gap-2">
        <h2 id="about-who" className={H2}>[LANCE: heading, who this is for]</h2>
        <p className={BODY}>[LANCE: who this is for, 1–2 sentences, plain words]</p>
      </section>

      <section data-section="how" aria-labelledby="about-how" className="flex flex-col gap-2">
        <h2 id="about-how" className={H2}>[LANCE: heading, how it works]</h2>
        <ol className={`flex list-decimal flex-col gap-1.5 pl-5 ${BODY}`}>
          <li>[LANCE: step 1, browse paid programs, one sentence]</li>
          <li>[LANCE: step 2, compare two or three side by side, one sentence]</li>
          <li>[LANCE: step 3, read what happened to people who went before, one sentence]</li>
        </ol>
      </section>

      <section data-section="isnt" aria-labelledby="about-isnt" className="flex flex-col gap-2">
        <h2 id="about-isnt" className={H2}>[LANCE: heading, what Reroute isn&apos;t]</h2>
        <div className="rounded-lg border bg-card px-4 py-4 text-card-foreground">
          <ul className={`flex list-disc flex-col gap-1.5 pl-5 ${BODY}`}>
            <li>[LANCE: what Reroute isn&apos;t, bullet 1]</li>
            <li>[LANCE: what Reroute isn&apos;t, bullet 2]</li>
            <li>[LANCE: what Reroute isn&apos;t, bullet 3]</li>
          </ul>
        </div>
      </section>

      <section data-section="numbers" aria-labelledby="about-numbers" className="flex flex-col gap-2">
        <h2 id="about-numbers" className={H2}>[LANCE: heading, where the numbers come from]</h2>
        <p className={BODY}>[LANCE: how outcomes are counted, 2 sentences, no percentages]</p>
      </section>

      <section data-section="ari" aria-labelledby="about-ari" className="flex flex-col gap-2">
        <h2 id="about-ari" className={H2}>[LANCE: heading, about Ari]</h2>
        <p className={BODY}>[LANCE: about Ari, one sentence: Ari explains, the numbers come from the site]</p>
      </section>

      <section data-section="made" aria-labelledby="about-made" className="flex flex-col gap-2">
        <h2 id="about-made" className={H2}>[LANCE: heading, who made this]</h2>
        <p className={BODY}>[LANCE: your name and one line, Next Chapter Fall &apos;26]</p>
      </section>

      <section data-section="next" aria-labelledby="about-next" className="flex flex-col gap-3">
        <h2 id="about-next" className={H2}>[LANCE: heading, what to do next]</h2>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
          <Link href="/programs" className={buttonVariants({ size: "lg" })}>
            Browse programs
          </Link>
          <Link
            href={EXAMPLE_COMPARE_HREF}
            className="rounded-sm py-2 text-base text-primary underline underline-offset-4 outline-none hover:text-primary/80 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            See an example comparison
          </Link>
        </div>
      </section>
    </div>
  );
}
