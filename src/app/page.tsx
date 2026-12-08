import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ABOUT_HREF, EXAMPLE_COMPARE_HREF } from "@/lib/siteLinks";

const IS = [
  "A way to compare paid programs by where people actually ended up.",
  "Pay shown first, in the unit the program uses.",
  "All sample data. None of these are real opportunities.",
];

const ISNT = [
  "Not a job board. You can't apply here.",
  "Not a ranking. No scores, no \"best program.\"",
  "Ari explains the numbers but doesn't pick for you.",
];

const STEPS = ["Know what it pays.", "See where it leads.", "Make your own choice."];

// Footer links: same text and look, with a 44 px tall tap area (DESIGN-SYSTEM 3).
const FOOTER_LINK = "inline-flex min-h-11 items-center align-middle underline underline-offset-4 hover:text-foreground";

// Static landing page; the .dark wrapper scopes the Night drive dark tokens to this screen only.
export default function LandingPage() {
  return (
    <div className="dark flex flex-1 flex-col bg-background text-foreground">
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-10 px-4 pt-8 pb-12 sm:px-6 sm:pt-12">
        <p className="w-fit rounded-full border px-3 py-1 text-sm text-muted-foreground">
          Sample data, not real opportunities.
        </p>

        <section className="hero-rise flex flex-col gap-5">
          <h1 className="text-[36px] leading-[1.15] font-extrabold tracking-tight text-balance sm:text-[60px]">
            See where paid programs actually lead.
          </h1>
          <p className="max-w-prose text-lg text-pretty text-foreground/85">
            Compare learn-and-earn programs by what they pay and where people who went before you ended up.
          </p>
          {/* ONE primary action and ONE secondary action. */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
            <Link href="/programs" className={`${buttonVariants({ size: "action-lg" })} w-full sm:w-auto`}>
              Explore programs
            </Link>
            <Link
              href={EXAMPLE_COMPARE_HREF}
              className={`${buttonVariants({ variant: "outline", size: "action" })} w-full sm:w-auto`}
            >
              See an example comparison
            </Link>
          </div>
        </section>

        <div aria-hidden className="night-road h-40 rounded-xl sm:h-56" />

        <section aria-label="How it works" className="flex flex-col gap-4">
          <ol className="grid gap-3 sm:grid-cols-3">
            {STEPS.map((step, i) => (
              <Card as="li" key={step} className="flex flex-col gap-3 md:p-5">
                <span
                  aria-hidden
                  className="flex size-10 items-center justify-center rounded-full bg-action font-heading text-base font-semibold text-action-foreground"
                >
                  {i + 1}
                </span>
                <span className="font-heading text-lg leading-6 font-semibold">{step}</span>
              </Card>
            ))}
          </ol>
          <p className="text-lg font-medium text-foreground">No rankings. No pressure. You decide.</p>
        </section>

        <details className="group rounded-[20px] border bg-card text-card-foreground">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-[20px] px-5 py-3 font-heading text-lg font-semibold [&::-webkit-details-marker]:hidden">
            What Reroute is, and isn&apos;t
            <ChevronDown aria-hidden className="size-5 shrink-0 transition-transform duration-150 group-open:rotate-180" />
          </summary>
          <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
            {[
              { title: "Reroute is", items: IS },
              { title: "Reroute isn't", items: ISNT },
            ].map(({ title, items }) => (
              <div key={title}>
                <h2 className="mb-2 font-heading text-base font-semibold text-primary">{title}</h2>
                <ul className="flex list-disc flex-col gap-1.5 pl-5 text-foreground/85">
                  {items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </details>
      </main>

      <footer className="border-t px-4 py-6 text-center text-sm text-muted-foreground">
        Built by Lance Gonzalez · Next Chapter Fall &apos;26 ·{" "}
        <Link href={ABOUT_HREF} className={FOOTER_LINK}>
          About Reroute
        </Link>{" "}
        ·{" "}
        <Link href="/whats-next" className={FOOTER_LINK}>
          What&apos;s next
        </Link>{" "}
        ·{" "}
        <Link href="/navigator" className={FOOTER_LINK}>
          Admin · Navigator sign-in
        </Link>
      </footer>
    </div>
  );
}
