"use client";

import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormNotice, ProgramForm } from "@/components/ProgramForm";
import type { ProgramFormState } from "@/app/navigator/actions";
import type { ProgramErrors, RawProgramInput } from "@/lib/validateProgramInput";
import { FLYER_ACCEPT, MAX_FLYER_BYTES, fitWithin } from "@/lib/flyer/flyerImage";
import { SAMPLE_DRAG_TYPE, sampleFlyerById, type SampleFlyer } from "@/lib/flyer/sampleFlyers";
import { SampleFlyerTray } from "@/components/SampleFlyerTray";
import { FILLED_LINE, fillScrollBehavior } from "@/lib/flyer/fillCue";

type Draft = { values: RawProgramInput; errors: ProgramErrors; banner: string };
// v2 (participants): the same panel, pointed at another route with its own words. Defaults keep v1 exactly.
type Props = {
  action: (prev: ProgramFormState, formData: FormData) => Promise<ProgramFormState>;
  endpoint?: string;
  submitLabel?: string;
  title?: string;
  intro?: string;
  hideConditions?: boolean; // participants: the server always saves Unknown
  samples?: boolean; // the "Try a sample flyer" tray (and drop onto the panel); off keeps v1 exactly
  fillCue?: boolean; // Send a flyer (Dec 15): glide to Program name, one polite line, filled fields stand out; off keeps v1 exactly
};
const NAVIGATOR_INTRO =
  "Take or choose a photo of a program flyer. AI fills in the form below from what the flyer says, and leaves the rest blank. Check every field before you save. The photo isn't kept.";

const BY_HAND = "You can still fill in the form by hand.";
const CLIENT_TIMEOUT_MS = 28_000; // just under the route's 30 s limit

// Phone photos are often 3–12 MB: redraw at 1,600 px max as a JPEG so the upload stays well under 4 MB.
async function shrinkPhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const { width, height } = fitWithin(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error("encode");
  return blob;
}

// Flyer Drop: a navigator photographs a flyer; the server's AI draft pre-fills the existing Add program form. Nothing is
// saved until the navigator presses Add program (the same save and checks as typing it by hand).
export function FlyerDrop({ action, endpoint = "/api/flyer-drop", submitLabel = "Add program", title = "Add from a flyer", intro = NAVIGATOR_INTRO, hideConditions = false, samples = false, fillCue = false }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<"idle" | "reading">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [formKey, setFormKey] = useState(0);

  // Once Ari's draft is in the form, bring the AI draft banner near the top (line and Program name under it): a glide, or a
  // jump under Reduce Motion. Focus stays put.
  useEffect(() => {
    if (!fillCue || formKey === 0) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frame = requestAnimationFrame(() => {
      document.querySelector("[data-form-notice]")?.scrollIntoView({ block: "start", behavior: fillScrollBehavior(reduce) });
    });
    return () => cancelAnimationFrame(frame);
  }, [fillCue, formKey]);

  async function read(file: File) {
    setMessage(null);
    setPhase("reading");
    try {
      let photo: Blob;
      try {
        photo = await shrinkPhoto(file);
      } catch {
        if (file.size > MAX_FLYER_BYTES) throw new Error("That photo couldn't be opened. Try a JPG or PNG.");
        photo = file; // the browser can't redraw it; the server still checks its type
      }
      const body = new FormData();
      body.append("photo", photo, "flyer.jpg");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
      let res: Response;
      try {
        res = await fetch(endpoint, { method: "POST", body, signal: controller.signal });
      } catch {
        throw new Error(controller.signal.aborted ? `Reading the flyer took too long. Try again. ${BY_HAND}` : `Couldn't reach Flyer Drop. ${BY_HAND}`);
      } finally {
        clearTimeout(timer);
      }
      const json = (await res.json().catch(() => null)) as ({ ok: true } & Draft) | { ok: false; message: string } | null;
      if (!json) throw new Error(`We couldn't read that flyer right now. ${BY_HAND}`);
      if (!json.ok) throw new Error(json.message);
      setDraft({ values: json.values, errors: json.errors, banner: json.banner });
      setFormKey((k) => k + 1); // remount the form with the draft as its starting values
    } catch (error) {
      setMessage(error instanceof Error ? error.message : `We couldn't read that flyer right now. ${BY_HAND}`);
    } finally {
      setPhase("idle");
      if (input.current) input.current.value = ""; // the same photo can be picked again
    }
  }

  // A sample is fetched from our own static files and then read like any chosen photo: same route, same cap.
  async function pickSample(flyer: SampleFlyer) {
    if (phase === "reading") return;
    try {
      const res = await fetch(flyer.file);
      if (!res.ok) throw new Error("sample");
      const blob = await res.blob();
      await read(new File([blob], flyer.file.split("/").pop()!, { type: blob.type || "image/png" }));
    } catch {
      setMessage(`That sample couldn't be loaded. ${BY_HAND}`);
    }
  }

  // Drop onto the panel: a tray tile (by id, only ids in the list) or an image file from the desktop.
  function onDrop(e: React.DragEvent) {
    if (!samples) return;
    e.preventDefault();
    const sample = sampleFlyerById(e.dataTransfer.getData(SAMPLE_DRAG_TYPE));
    if (sample) return void pickSample(sample);
    const file = e.dataTransfer.files?.[0];
    if (file && phase !== "reading") void read(file);
  }

  return (
    <div className="flex flex-col gap-6">
      <section
        data-flyer-endpoint={endpoint}
        data-flyer-drop-zone={samples ? "" : undefined}
        aria-labelledby="flyer-drop-title"
        onDragOver={samples ? (e) => e.preventDefault() : undefined}
        onDrop={samples ? onDrop : undefined}
        className="flex flex-col gap-3 rounded-[20px] border bg-card p-5 text-card-foreground shadow-[var(--shadow-card)]"
      >
        <h2 id="flyer-drop-title" className="font-heading text-xl font-bold">{title}</h2>
        <p className="text-foreground">{intro}</p>
        <input
          ref={input}
          id="flyer-photo"
          type="file"
          accept={FLYER_ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void read(file);
          }}
        />
        {/* aria-disabled, not disabled, so keyboard focus stays on the button while the flyer is read (review fix). */}
        <Button
          type="button"
          size="action"
          className="w-full sm:w-fit aria-disabled:cursor-wait aria-disabled:opacity-80"
          aria-disabled={phase === "reading"}
          onClick={() => phase !== "reading" && input.current?.click()}
        >
          <Camera aria-hidden="true" />
          {phase === "reading" ? "Reading the flyer…" : "Take or choose a photo"}
        </Button>
        <p className="text-sm text-muted-foreground">JPG, PNG or WebP.</p>
        {samples && <SampleFlyerTray busy={phase === "reading"} onPick={(f) => void pickSample(f)} />}
        <p role="status" className="sr-only">
          {phase === "reading" ? "Reading the flyer…" : draft && !fillCue ? "The form below is filled in from the flyer. Check every field." : ""}
        </p>
        {message && (
          <p role="alert" className="rounded-lg border border-destructive bg-card px-4 py-2 text-sm text-destructive">
            {message}
          </p>
        )}
      </section>

      {fillCue && (
        // Banner, then the line, then the form. The live line stays mounted so its text is announced when the draft lands.
        <div className={draft ? "flex flex-col gap-3" : "contents"}>
          {draft && <FormNotice className="scroll-mt-4">{draft.banner}</FormNotice>}
          <p role="status" aria-live="polite" data-flyer-filled-line className="font-semibold text-foreground empty:hidden">
            {draft ? FILLED_LINE : ""}
          </p>
        </div>
      )}
      <ProgramForm
        key={formKey}
        markFilled={fillCue && !!draft}
        action={action}
        submitLabel={submitLabel}
        hideConditions={hideConditions}
        initialValues={draft?.values}
        initialErrors={draft?.errors}
        notice={fillCue ? undefined : draft?.banner}
      />
    </div>
  );
}
