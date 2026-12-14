import type { Metadata } from "next";

// a-og-image (Lance, Dec 13): the share preview for every page (LinkedIn, Slack, iMessage). The root layout spreads
// shareMetadata; app/opengraph-image and app/twitter-image draw the 1200×630 picture from SHARE and SHARE_COLORS.
export const SITE_URL = "https://reroutenav.com";
const TITLE = "Reroute | See where paid programs lead";
const DESCRIPTION = "Paid programs for people coming home. See what each one pays and where people who went before you ended up.";

export const SHARE = {
  line: "See where paid programs actually lead.",
  site: "reroutenav.com",
  tag: "Sample data",
  alt: "Reroute: See where paid programs actually lead. reroutenav.com. Sample data.",
  size: { width: 1200, height: 630 },
} as const;

// Brand colors on a light background (DESIGN-SYSTEM §1): Midnight text on Warm Canvas, Balanced Slate for the address,
// a Signal Amber tag with a Midnight label. Each pair is AA (checked in shareMeta.test.ts).
export const SHARE_COLORS = {
  background: "#F6F5F0",
  text: "#101820",
  site: "#5F6B76",
  tagFill: "#FFBF47",
  tagText: "#101820",
  route: "#00796F",
} as const;

export const shareMetadata = {
  metadataBase: new URL(SITE_URL),
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/", siteName: "Reroute", type: "website", locale: "en_US" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
} satisfies Metadata;
