// ElevenLabs text to speech, server side only. No key → no client (the browser then uses its own voice).
export const ELEVENLABS_MODEL = "eleven_flash_v2_5"; // the fast, low-cost model
export const ELEVENLABS_OUTPUT = "mp3_44100_64";
const VOICE_ID = /^[A-Za-z0-9]{20}$/;

export type TtsClient = { speak(args: { text: string; voiceId: string; signal: AbortSignal }): Promise<ArrayBuffer> };

export function createElevenLabsClient(key: string | undefined = process.env.ELEVENLABS_API_KEY, fetchImpl: typeof fetch = fetch): TtsClient | null {
  if (!key) return null;
  return {
    async speak({ text, voiceId, signal }) {
      if (!VOICE_ID.test(voiceId)) throw new Error("bad voice id");
      const res = await fetchImpl(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=${ELEVENLABS_OUTPUT}`, {
        method: "POST",
        headers: { "xi-api-key": key, "content-type": "application/json", accept: "audio/mpeg" },
        body: JSON.stringify({ text, model_id: ELEVENLABS_MODEL }),
        signal,
      });
      if (!res.ok) throw new Error(`text to speech answered ${res.status}`);
      if (!(res.headers.get("content-type") ?? "").startsWith("audio/")) throw new Error("not audio");
      return res.arrayBuffer();
    },
  };
}
