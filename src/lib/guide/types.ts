// A step is a short sentence; a part marked `control` is the exact label of a real button, link or box on that page
// (shown bold, and checked against `sources` by a test so a step can never name something that isn't there).
export type GuidePart = { text: string; control?: true };
export type GuideStep = { parts: GuidePart[] };

export type PageGuide = {
  path: string; // the page's exact path; sub-pages get no guide
  steps: GuideStep[]; // 2 or 3
  sources: string[]; // files that hold the labels the steps name
  // Steps for the page's empty or error state: used when no element matches `whenMissing` (checked when it opens).
  empty?: { whenMissing: string; steps: GuideStep[] };
  // Where the button sits: the page's own column width and how far down its title is (classes written out for Tailwind).
  frame: { width: string; top: string };
};

export const say = (text: string): GuidePart => ({ text });
export const control = (text: string): GuidePart => ({ text, control: true });
