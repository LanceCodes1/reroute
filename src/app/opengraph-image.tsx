import { SHARE } from "@/lib/shareMeta";
import { shareImage } from "@/lib/og/shareImage";

// The share preview image for every page (a-og-image, Lance, Dec 13).
export const alt = SHARE.alt;
export const size = SHARE.size;
export const contentType = "image/png";

export default function Image() {
  return shareImage();
}
