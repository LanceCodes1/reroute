import Link from "next/link";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { EXAMPLE_COMPARE_HREF, ROUTES_HREF } from "@/lib/siteLinks";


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
        <Link href="/navigator" className="underline underline-offset-4 hover:text-foreground">
          Navigator sign-in
        </Link>
      </footer>
    </div>
  );
}
