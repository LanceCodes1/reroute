"use client";

import { Volume2, VolumeX } from "lucide-react";
import { VOICE_OPTIONS, parseVoiceChoice } from "@/lib/voice/voices";
import type { AriVoice } from "@/components/useAriVoice";

// The voice picker and Mute, inside the Copilot sheet. No motion: state shows as text, the pressed style and the icon.
const FOCUS = "focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus";

export function AriVoiceControls({ voice }: { voice: AriVoice }) {
  if (!voice.enabled) return null;
  return (
    <div data-ari-voice className="flex flex-wrap items-center gap-2">
      <label htmlFor="ari-voice-choice" className="text-sm">
        Ari&apos;s voice
      </label>
      <select
        id="ari-voice-choice"
        value={voice.choice}
        onChange={(e) => voice.setChoice(parseVoiceChoice(e.target.value))}
        className={`min-h-11 cursor-pointer rounded-lg border border-input bg-background px-2 ${FOCUS}`}
      >
        {VOICE_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {voice.choice !== "off" && (
        <button
          type="button"
          aria-pressed={voice.muted}
          aria-label="Mute Ari"
          onClick={voice.toggleMute}
          className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border px-3 font-semibold ${voice.muted ? "border-primary bg-primary text-primary-foreground" : "border-primary text-primary hover:bg-primary/10"} ${FOCUS}`}
        >
          {voice.muted ? <VolumeX aria-hidden className="size-4" /> : <Volume2 aria-hidden className="size-4" />}
          <span aria-hidden>Mute</span>
        </button>
      )}
      {/* a-ios-voice: sound was blocked (clip and browser voice both failed), so say why instead of staying silent. */}
      {voice.soundLine && (
        <p data-ari-sound-line role="status" className="w-full text-xs text-muted-foreground">
          {voice.soundLine}
        </p>
      )}
    </div>
  );
}
