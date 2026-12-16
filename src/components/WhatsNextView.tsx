import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { PAGE_HEADING } from "@/lib/pageHeading";
import { MY_ROUTE_LINE, REROUTE_INSIDE_LINE, ROUTE_SHARING_LINE } from "@/lib/previews";

// L2 "What's next": what works today and what comes next. No dates, numbers or partner names. The three "Coming next"
// sentences are Lance's, word for word (Dec 7); Reroute Inside's meaning is written down in docs/scope.md.
const H2 = "font-heading text-[22px] leading-7 font-bold text-primary md:text-[26px] md:leading-8";
const BODY = "text-foreground/85";

// Each was checked live on Dec 7: Compare, Path Builder and Ask Ari (production smoke), navigator approval (/navigator),
// and the read-only Claude connector (reroutenav.com/api/mcp lists three read-only tools).
const LIVE_TODAY = [
  { title: "Compare programs", body: "Put two or three paid programs side by side, with pay first and where each one led." },
  { title: "Path Builder", body: "See what each path could earn month by month, and where people tended to stop." },
  { title: "Ask Ari", body: "Ari explains the numbers and the trade-offs. You make the decision." },
  { title: "Navigator approval", body: "Reports from people who went through a program count only after a navigator approves them." },
  { title: "Reroute in Claude", body: "Add Reroute to Claude to look up programs, pay and outcomes. It only reads and can't change anything." },
  // Flyer Drop v1 (Dec 9): live for navigators; Lance's sentence from docs/scope.md, word for word.
  // Radar sweep (Dec 14, Lance): the link goes to the live page and says "Send a flyer".
  {
    title: "Flyer Drop",
    body: "Snap a photo of a program flyer, and Reroute turns it into a listing for a navigator to approve.",
    link: { href: "/flyer-drop", label: "Send a flyer" },
  },
  // Radar sweep (Dec 14, Lance): four more live features, titles only except Ari Copilot's line ("two-minute" is spelled
  // out: this page shows no digits).
  { title: "Build my stack" },
  { title: "Sample routes" },
  { title: "Ari Copilot", body: "Type or talk, answers out loud." },
  { title: "The two-minute story video" },
];

const COMING_NEXT = [
  // a-coming-soon (Lance, Dec 14): Reroute Inside and Route sharing get preview pages like My Route (U45). One copy of
  // each sentence, shared with its preview page.
  { title: "Reroute Inside", body: REROUTE_INSIDE_LINE, preview: "/whats-next/reroute-inside" },
  { title: "Route sharing", body: ROUTE_SHARING_LINE, preview: "/whats-next/route-sharing" },
  { title: "My Route", body: MY_ROUTE_LINE, preview: "/whats-next/my-route" }, // U45
];

type CardLink = { href: string; label: string };

function Item({ title, body, soon, preview, link }: { title: string; body?: string; soon?: boolean; preview?: string; link?: CardLink }) {
  // A preview card links as "See the <title> preview"; a live card can name its own link.
  const to = link ?? (preview ? { href: preview, label: `See the ${title} preview` } : null);
  return (
    // U50: a card with a preview is clickable as a whole (its link covers the card), so it lifts; the others never move.
    <Card as="li" className={`flex flex-col gap-2 ${to ? "lift-within" : ""}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h3 className="font-heading text-lg leading-6 font-bold md:text-xl md:leading-7">{title}</h3>
        {/* A word, not a color: the tag reads "Coming soon". */}
        {soon && (
          <span className="rounded-full border bg-muted px-3 py-0.5 text-sm font-semibold text-foreground">Coming soon</span>
        )}
      </div>
      {body && <p className={BODY}>{body}</p>}
      {to && (
        <Link
          href={to.href}
          className="inline-flex min-h-11 w-fit items-center font-medium text-primary underline underline-offset-4 after:absolute after:inset-0 after:rounded-[20px] focus-visible:outline-none! focus-visible:after:outline-3 focus-visible:after:outline-focus focus-visible:after:outline-offset-2"
        >
          {to.label} →
        </Link>
      )}
    </Card>
  );
}

export function WhatsNextView() {
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <h1 className={`title-glow ${PAGE_HEADING}`}>What&apos;s next</h1>
        <p className="text-lg">What Reroute does today, and what comes next.</p>
      </header>

      <section data-section="live" aria-labelledby="whats-next-live" className="flex flex-col gap-4">
        <h2 id="whats-next-live" className={H2}>Live today</h2>
        <ul className="flex flex-col gap-3">
          {LIVE_TODAY.map((item) => (
            <Item key={item.title} {...item} />
          ))}
        </ul>
      </section>

      <section data-section="next" aria-labelledby="whats-next-next" className="flex flex-col gap-4">
        <h2 id="whats-next-next" className={H2}>Coming next</h2>
        <ul className="flex flex-col gap-3">
          {COMING_NEXT.map((item) => (
            <Item key={item.title} {...item} soon />
          ))}
        </ul>
      </section>

      <div className="flex flex-col gap-5 border-t pt-6">
        <p className={BODY}>Today&apos;s programs are sample data. Real programs come after testing with navigators and partners.</p>
        <Link href="/programs" className={cn(buttonVariants({ size: "action-lg" }), "w-full sm:w-fit")}>
          Explore programs
        </Link>
      </div>
    </div>
  );
}
