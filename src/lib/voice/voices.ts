// Ari's voices (Lance, Dec 13). The browser only ever sends a key; the server maps it to the ElevenLabs voice id.
export const VOICES = {
  savvy: { label: "Savvy", id: "ogwqBH5bbF03DSbNiRNN" },
  zion: { label: "Zion", id: "6OzrBCQf8cjERkYgzSg8" },
  trinity: { label: "Trinity", id: "EtBr43MW0sMHh44Pdij6" },
} as const;

export type VoiceKey = keyof typeof VOICES;
export type VoiceChoice = VoiceKey | "off";

export const DEFAULT_VOICE_CHOICE: VoiceChoice = "off"; // Lance, Dec 13: silent until the person picks a voice
export const VOICE_CHOICE_KEY = "reroute.ariVoice.v1"; // localStorage: remembered per browser
export const VOICE_MUTED_KEY = "reroute.ariVoiceMuted.v1";

export const VOICE_OPTIONS: readonly { value: VoiceChoice; label: string }[] = [
  ...(Object.keys(VOICES) as VoiceKey[]).map((k) => ({ value: k, label: VOICES[k].label })),
  { value: "off", label: "Off" },
];

const isVoiceKey = (v: unknown): v is VoiceKey => typeof v === "string" && Object.hasOwn(VOICES, v);

export const voiceIdFor = (key: unknown): string | null => (isVoiceKey(key) ? VOICES[key].id : null);
export const parseVoiceChoice = (raw: unknown): VoiceChoice => (isVoiceKey(raw) ? raw : "off");
export const parseMuted = (raw: unknown): boolean => raw === "1";
