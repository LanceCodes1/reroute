import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { ARI_SIGN_IN_BUTTON, ARI_SIGN_IN_LINE, ARI_SIGN_IN_TITLE } from "@/lib/ariInvite";
import { cn } from "@/lib/utils";

// U48 card 1 (signed out): what signing in unlocks, and the one amber button. Its glow pulses 3 times, then rests; none with
// Reduce Motion. No typing box here: signed out, a note would never reach Ari.
export function AriSignInCard({ href }: { href: string }) {
  return (
    <section aria-labelledby="ari-sign-in-title" className="flex flex-col gap-3 rounded-[16px] border border-edge bg-muted p-4 md:p-5">
      <h3 id="ari-sign-in-title" className="font-heading text-lg leading-tight font-bold text-foreground">
        {ARI_SIGN_IN_TITLE}
      </h3>
      <p className="text-foreground">{ARI_SIGN_IN_LINE}</p>
      {/* cn merges the classes so the button size's 16 px text wins over the base 14 px, as in <Button>. */}
      <Link
        href={href}
        className={cn(buttonVariants({ size: "action-lg" }), "w-full motion-safe:animate-[ari-glow_1.8s_ease-in-out_3] sm:w-fit")}
      >
        {ARI_SIGN_IN_BUTTON}
      </Link>
    </section>
  );
}
