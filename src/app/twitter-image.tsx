import { SHARE } from "@/lib/shareMeta";
import { shareImage } from "@/lib/og/shareImage";

// Same picture for X/Twitter's large image card.
export const alt = SHARE.alt;
export const size = SHARE.size;
export const contentType = "image/png";

export default function Image() {
  return shareImage();
}
