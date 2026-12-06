import Link from "next/link";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { ABOUT_HREF, EXAMPLE_COMPARE_HREF, ROUTES_HREF } from "@/lib/siteLinks";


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

const POINTS = [
  "Pay first, outcomes right next to it.",
  "No scores. You decide.",
  "Ask Ari to explain the numbers in plain words.",
];

// Static landing page; the .dark wrapper scopes the Night drive dark tokens to this screen only.
export default function LandingPage() {
  return (
    <div className="dark flex flex-1 flex-col bg-background text-foreground">
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-10 px-4 pt-8 pb-12 sm:px-6 sm:pt-12">
        <p className="w-fit rounded-full border px-3 py-1 text-xs text-muted-foreground">
          Sample data, not real opportunities.
        </p>

        <section className="hero-rise flex flex-col gap-5">
          <h1 className="text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
            See where paid programs actually lead.
          </h1>
          <p className="max-w-prose text-lg text-pretty text-foreground/85">
            Compare learn-and-earn programs by what they pay and where people who went before you ended up.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
            <Link href="/programs" className={cn(buttonVariants({ size: "lg" }), "h-12 px-6 text-base")}>
              Browse programs
            </Link>
            <Link
              href={EXAMPLE_COMPARE_HREF}
              className="self-start rounded-sm py-2 text-base text-primary underline underline-offset-4 outline-none hover:text-primary/80 focus-visible:ring-3 focus-visible:ring-ring/50 sm:self-auto"
            >
              See an example comparison
            </Link>
            <Link
              href={ROUTES_HREF}
              className="self-start rounded-sm py-2 text-base text-primary underline underline-offset-4 outline-none hover:text-primary/80 focus-visible:ring-3 focus-visible:ring-ring/50 sm:self-auto"
            >
              See three sample routes
            </Link>
          </div>
        </section>

        <div aria-hidden className="night-road h-40 rounded-xl sm:h-56" />

        <section aria-labelledby="what-reroute-is" className="flex flex-col gap-4">
          <h2 id="what-reroute-is" className="text-2xl font-semibold tracking-tight">
            What Reroute is, and isn&apos;t
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { title: "Reroute is", items: IS },
              { title: "Reroute isn't", items: ISNT },
            ].map(({ title, items }) => (
              <div key={title} className="rounded-lg border bg-card px-4 py-4 text-card-foreground">
                <h3 className="mb-2 font-medium text-primary">{title}</h3>
                <ul className="flex list-disc flex-col gap-1.5 pl-5 text-foreground/85">
                  {items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <ul className="grid gap-3 sm:grid-cols-3">
          {POINTS.map((point) => (
            <li key={point} className="rounded-lg border bg-card px-4 py-3 text-card-foreground">
              {point}
            </li>
          ))}
        </ul>
      </main>

      <footer className="border-t px-4 py-6 text-center text-sm text-muted-foreground">
        Built by Lance Gonzalez · Next Chapter Fall &apos;26 ·{" "}
        <Link href={ABOUT_HREF} className="underline underline-offset-4 hover:text-foreground">
          About Reroute
        </Link>{" "}
        ·{" "}
        <Link href="/navigator" className="underline underline-offset-4 hover:text-foreground">
          Admin · Navigator sign-in
        </Link>
      </footer>
    </div>
  );
}
