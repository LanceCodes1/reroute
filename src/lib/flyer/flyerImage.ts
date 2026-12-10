// Flyer photos: JPG, PNG or WebP only, known by their own first bytes (never the file name or claimed type).
export const MAX_FLYER_BYTES = 4 * 1024 * 1024; // under Vercel's 4.5 MB request limit
export const MAX_FLYER_SIDE = 1600; // the phone shrinks photos to this before upload
export const FLYER_ACCEPT = "image/jpeg,image/png,image/webp";

export type FlyerMediaType = "image/jpeg" | "image/png" | "image/webp";

const starts = (b: Uint8Array, bytes: number[], at = 0) => bytes.every((v, i) => b[at + i] === v);
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

export function sniffImageType(b: Uint8Array): FlyerMediaType | null {
  if (starts(b, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts(b, ascii("RIFF")) && starts(b, ascii("WEBP"), 8)) return "image/webp";
  return null;
}

// Fit inside max × max, keeping the shape; never enlarges.
export function fitWithin(width: number, height: number, max = MAX_FLYER_SIDE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}
