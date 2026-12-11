import { describe, expect, it } from "vitest";
import { flyerParticipantsEnabled } from "@/lib/flyer/flyerCap";

// Flyer Drop v2 (participants): its own off switch from the start. FLYER_DROP_PARTICIPANTS_DISABLED=1 hides the
// participant page and entry points and closes the participant route. The whole-feature switch turns it off too.
describe("participant off switch", () => {
  it("is on by default", () => {
    expect(flyerParticipantsEnabled({})).toBe(true);
  });

  it("FLYER_DROP_PARTICIPANTS_DISABLED=1 turns it off (spaces ignored)", () => {
    expect(flyerParticipantsEnabled({ FLYER_DROP_PARTICIPANTS_DISABLED: "1" })).toBe(false);
    expect(flyerParticipantsEnabled({ FLYER_DROP_PARTICIPANTS_DISABLED: " 1 " })).toBe(false);
  });

  it("any other value leaves it on (only 1 means off, like the navigator switch)", () => {
    for (const v of ["", "0", "true", "yes"]) expect(flyerParticipantsEnabled({ FLYER_DROP_PARTICIPANTS_DISABLED: v })).toBe(true);
  });

  it("the whole-feature switch FLYER_DROP_DISABLED=1 turns the participant side off too", () => {
    expect(flyerParticipantsEnabled({ FLYER_DROP_DISABLED: "1" })).toBe(false);
  });
});
