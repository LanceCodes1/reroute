import Link from "next/link";
import { useId } from "react";
import { Eye } from "lucide-react";
import { PREVIEW_BANNER } from "@/lib/previews";
import { PAGE_HEADING } from "@/lib/pageHeading";

// U45: shared pieces for preview pages. The banner sits at the top in a neutral strip (amber is for actions, so it
// never reads as a button); buttons that don't work yet are visibly off and
// say why in words (not by fading alone).
export function PreviewBanner({ text = PREVIEW_BANNER }: { text?: string }) {
  return (
    <div
      role="note"
      data-preview-banner
      className="flex items-start gap-3 border-y-2 border-foreground bg-muted px-4 py-3 text-base leading-6 font-bold text-foreground"
    >
      <Eye aria-hidden className="mt-0.5 size-5 shrink-0" />
      <span>{text}</span>
    </div>
  );
}

// ariaOnly (a-coming-soon-2, Lance Dec 15): aria-disabled instead of disabled, so the button stays focusable and a screen
// reader still finds it and its reason; it has no handler, so a tap does nothing.
export function OffButton({ children, ariaOnly = false }: { children: React.ReactNode; ariaOnly?: boolean }) {
  const reason = useId();
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      <button
        type="button"
        {...(ariaOnly ? { "aria-disabled": true } : { disabled: true })}
        aria-describedby={reason}
        className="inline-flex h-[52px] cursor-not-allowed items-center rounded-[16px] border-2 border-dashed border-edge bg-muted px-5 text-base font-semibold text-muted-foreground"
      >
        {children}
      </button>
      <span id={reason} className="text-sm text-muted-foreground">
        Not working yet
      </span>
    </span>
  );
}

export function BackToWhatsNext() {
  return (
    <Link href="/whats-next" className="inline-flex min-h-11 w-fit items-center text-sm text-primary underline underline-offset-4">
      ← What&apos;s next
    </Link>
  );
}

export const PREVIEW_H1 = PAGE_HEADING;
export const PREVIEW_H2 = "font-heading text-[22px] leading-7 font-bold text-primary md:text-[26px] md:leading-8";
