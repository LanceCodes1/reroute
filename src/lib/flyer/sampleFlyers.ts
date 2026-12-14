// "Try a sample flyer" tray (Lance approved Dec 10): six fictional flyers in public/sample-flyers, so a demo never needs
// Finder or a camera roll. A picked sample is fetched as a file and read exactly like a chosen photo (same route, same
// daily cap, nothing stored). Rebuild the images with: node e2e/fixtures/make-sample-flyers.mjs
// Dec 12 (Lance): Northgate, Lakeview and Sunline show real-world photos of the same flyers (made outside the repo, not
// rebuilt by the script); their clean PNGs stay in public/sample-flyers.
// Dec 13 (Lance): Bridgeway (held up at a resource fair) and Open Door (on a lobby screen) follow; flat PNGs kept too.
export const SAMPLE_FLYER_LABEL = "Sample flyer — fictional program";
export const SAMPLE_TRAY_HEADING = "No flyer handy? Try a sample.";

export type SampleFlyer = {
  id: string;
  file: string;
  thumb: string;
  title: string;
  alt: string;
  shows: "hourly" | "photo" | "per_period" | "milestone" | "total" | "not_specified"; // what this flyer exercises
};

export const SAMPLE_FLYERS: readonly SampleFlyer[] = [
  {
    id: "bridgeway",
    file: "/sample-flyers/bridgeway-photo.jpg",
    thumb: "/sample-flyers/bridgeway-photo-thumb.webp",
    title: "Community Navigator & Case Manager Pathway",
    alt: "Sample flyer: a photo of the Community Navigator & Case Manager Pathway flyer held up at a resource fair, $25 an hour while you train",
    shows: "hourly",
  },
  {
    id: "harbor-lights-photo",
    file: "/sample-flyers/harbor-lights-photo.jpg",
    thumb: "/sample-flyers/harbor-lights-photo-thumb.webp",
    title: "Harbor Lights Welding Pathway",
    alt: "Sample flyer: a photo of the Harbor Lights Welding Pathway flyer pinned to a corkboard, $18 an hour",
    shows: "photo",
  },
  {
    id: "northgate-farm",
    file: "/sample-flyers/northgate-farm-photo.jpg",
    thumb: "/sample-flyers/northgate-farm-photo-thumb.webp",
    title: "Northgate Urban Farm Crew",
    alt: "Sample flyer: a photo of the Northgate Urban Farm Crew flyer taped in a shop window, a $400 weekly stipend",
    shows: "per_period",
  },
  {
    id: "lakeview-forklift",
    file: "/sample-flyers/lakeview-forklift-photo.jpg",
    thumb: "/sample-flyers/lakeview-forklift-photo-thumb.webp",
    title: "Lakeview Forklift & Warehouse Pathway",
    alt: "Sample flyer: a photo of the Lakeview Forklift & Warehouse Pathway flyer held in a hand at a bus stop, $1,500 paid in 3 milestones",
    shows: "milestone",
  },
  {
    id: "sunline-solar",
    file: "/sample-flyers/sunline-solar-photo.jpg",
    thumb: "/sample-flyers/sunline-solar-photo-thumb.webp",
    title: "Sunline Solar Install Bootcamp",
    alt: "Sample flyer: a photo of the Sunline Solar Install Bootcamp flyer on a table, $3,000 total plus a bus pass, boots and tools",
    shows: "total",
  },
  {
    id: "open-door-service",
    file: "/sample-flyers/open-door-service-photo.jpg",
    thumb: "/sample-flyers/open-door-service-photo-thumb.webp",
    title: "Open Door Customer Service Academy",
    alt: "Sample flyer: a photo of the Open Door Customer Service Academy flyer on a lobby screen, a paid program with pay not stated",
    shows: "not_specified",
  },
];

// Only ids in the list above: a drop carrying anything else is ignored.
export function sampleFlyerById(id: string): SampleFlyer | null {
  return SAMPLE_FLYERS.find((f) => f.id === id) ?? null;
}

export const SAMPLE_DRAG_TYPE = "application/x-reroute-sample-flyer";
