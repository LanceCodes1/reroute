import Link from "next/link";
import { Camera } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { BROWSE_FLYER_LINE, FLYER_SIGN_IN_HREF } from "@/lib/flyer/participantPage";
import { SEND_MESSAGES } from "@/lib/flyer/submitFlyer";
import { cn } from "@/lib/utils";

// Flyer Drop v2: the participant page's signed-out and sent states, and the quiet Browse entry.
export function FlyerSignedOut() {
  return (
    <section className="flex flex-col items-start gap-4">
      <p>{SEND_MESSAGES.signedOut}</p>
      <Link href={FLYER_SIGN_IN_HREF} className={buttonVariants({ size: "action" })}>
        Sign in
      </Link>
    </section>
  );
}

export function FlyerSent({ lines }: { lines: string[] }) {
  return (
    <section className="flex flex-col items-start gap-4 rounded-[20px] border bg-card p-5 text-card-foreground">
      <div role="status" className="flex flex-col gap-1">
        {lines.map((line, i) => (
          <p key={line} className={i === 0 ? "font-semibold text-foreground" : "text-foreground"}>
            {line}
          </p>
        ))}
      </div>
      <Link href="/programs" className="text-primary underline underline-offset-4">
        Back to programs
      </Link>
    </section>
  );
}

// Under the Browse list: the other option (teal-green outline, Round 3 colour roles), never an amber main button.
// The line wraps on phones (it is wider than 390 px on one line); the height grows from 52 px.
export function BrowseFlyerLink({ enabled }: { enabled: boolean }) {
  if (!enabled) return null;
  return (
    <Link
      href="/flyer-drop"
      className={cn(buttonVariants({ variant: "outline", size: "action" }), "mt-6 h-auto min-h-[52px] w-full whitespace-normal py-3 text-center border-alt-text text-alt-text hover:bg-alt/10 sm:w-fit")}
    >
      <Camera aria-hidden="true" />
      {BROWSE_FLYER_LINE}
    </Link>
  );
}
