"use client";

import { HOVER_LIFT } from "@/lib/selectedLook";
import { SAMPLE_DRAG_TYPE, SAMPLE_FLYERS, SAMPLE_FLYER_LABEL, SAMPLE_TRAY_HEADING, type SampleFlyer } from "@/lib/flyer/sampleFlyers";

// The "Try a sample flyer" tray: one button per fictional flyer (click, Enter or Space), also draggable onto the photo
// panel. Teal-green outline = the other option; hover = the shared lift (HOVER_LIFT, Lance Dec 14); the amber "Take or choose a photo" stays the main action.
export function SampleFlyerTray({ onPick, busy }: { onPick: (flyer: SampleFlyer) => void; busy: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="font-medium text-foreground">{SAMPLE_TRAY_HEADING}</p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {SAMPLE_FLYERS.map((f) => (
          <li key={f.id} className="min-w-0">
            <button
              type="button"
              draggable="true"
              data-sample-flyer={f.id}
              aria-label={`Try ${f.title} (${SAMPLE_FLYER_LABEL})`}
              aria-disabled={busy}
              onClick={() => !busy && onPick(f)}
              onDragStart={(e) => {
                e.dataTransfer.setData(SAMPLE_DRAG_TYPE, f.id);
                e.dataTransfer.effectAllowed = "copy";
              }}
              className={`flex h-full w-full min-h-11 cursor-pointer flex-col items-stretch gap-1.5 rounded-xl border-2 border-alt-text bg-card p-2 text-left text-card-foreground ${HOVER_LIFT} aria-disabled:cursor-wait aria-disabled:opacity-70`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- tiny static thumbnails; no resizing service needed */}
              <img src={f.thumb} alt="" width={320} height={428} loading="lazy" className="aspect-[3/4] w-full rounded-md border object-cover object-top" />
              <span className="text-sm font-semibold leading-snug">{f.title}</span>
              <span className="text-xs text-muted-foreground">{SAMPLE_FLYER_LABEL}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
