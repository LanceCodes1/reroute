import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { ARI_INVITE_LINE } from "@/lib/ariInvite";
import { cn } from "@/lib/utils";

// U5: one short line on what Ari adds, and the primary way in. Signed-out visitors can still ask for the quick summary.
export function AriSignInInvite({ href }: { href: string }) {
  return (
    <div className="flex flex-col gap-3 rounded-[16px] border border-edge bg-muted p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="font-semibold text-foreground">{ARI_INVITE_LINE}</p>
      {/* cn merges the classes so the button size's 16 px text wins over the base 14 px, as in <Button>. */}
      <Link href={href} className={cn(buttonVariants({ size: "action-lg" }), "w-full sm:w-auto")}>
        Sign in for Ari&apos;s full take
      </Link>
    </div>
  );
}
