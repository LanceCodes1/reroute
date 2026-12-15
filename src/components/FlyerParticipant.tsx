import Link from "next/link";
import { Camera } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { BROWSE_FLYER_LINE, FLYER_SIGN_IN_HREF } from "@/lib/flyer/participantPage";
import { SEND_MESSAGES } from "@/lib/flyer/submitFlyer";
import { cn } from "@/lib/utils";

// Flyer Drop v2: the participant page's signed-out and sent states, and the quiet Browse entry.
export const FLYER_SIGNED_OUT_INTRO = "Snap a photo of a program flyer. A navigator checks it before it goes live.";

export function FlyerSignedOut() {
  return (
    <section className="flex flex-col items-start gap-4">
      {/* Radar sweep (Dec 14, Lance's words): what Flyer Drop is, before the sign-in ask. */}
      <p>{FLYER_SIGNED_OUT_INTRO}</p>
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

// A slim line right under the Browse intro (Lance, Dec 11): the other option (teal-green outline, Round 3 colour roles),
// never an amber main button. Hover glow via .lift; 44 px+ tap area; the text wraps on phones (wider than 390 px on one line).
export function BrowseFlyerLink({ enabled }: { enabled: boolean }) {
  if (!enabled) return null;
  return (
    <Link
      href="/flyer-drop"
      className={cn(buttonVariants({ variant: "outline", size: "action" }), "lift h-auto min-h-11 w-full whitespace-normal py-2 text-center border-alt-text text-alt-text hover:bg-alt/10 sm:w-fit")}
    >
      <Camera aria-hidden="true" />
      {BROWSE_FLYER_LINE}
    </Link>
  );
}
