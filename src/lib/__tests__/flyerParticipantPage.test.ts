import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  BROWSE_FLYER_LINE,
  FLYER_SIGN_IN_HREF,
  PARTICIPANT_ENDPOINT,
  SEND_LABEL,
  sentLines,
} from "@/lib/flyer/participantPage";
import { SEND_MESSAGES } from "@/lib/flyer/submitFlyer";
import { BrowseFlyerLink, FlyerSent, FlyerSignedOut } from "@/components/FlyerParticipant";
import { FlyerDrop } from "@/components/FlyerDrop";

// Flyer Drop v2: the participant page /flyer-drop and its Browse entry. Words are Lance's approved wording.
const noop = async () => null;

describe("after sending", () => {
  it("1. 'Sent…' and how many are left today (server-computed, read from the redirect)", () => {
    expect(sentLines("2")).toEqual([SEND_MESSAGES.sent, "You can send 2 more today."]);
    expect(sentLines("1")).toEqual([SEND_MESSAGES.sent, "You can send 1 more today."]);
  });

  it("2. none left: the 'tomorrow' line", () => {
    expect(sentLines("0")).toEqual([SEND_MESSAGES.sent, SEND_MESSAGES.cap]);
  });

  it("3. anything odd in the address shows only 'Sent…'", () => {
    for (const bad of ["", "abc", "-1", "9", "2.5", undefined]) expect(sentLines(bad)).toEqual([SEND_MESSAGES.sent]);
  });

  it("4. the Sent panel is a status message with a way back to Browse", () => {
    const h = renderToStaticMarkup(createElement(FlyerSent, { lines: sentLines("2") }));
    expect(h).toContain('role="status"');
    expect(h).toContain(SEND_MESSAGES.sent);
    expect(h).toContain('href="/programs"');
  });
});

describe("signed out", () => {
  it("5. 'Sign in to send a flyer' with a sign-in link that comes back here", () => {
    expect(FLYER_SIGN_IN_HREF).toBe("/sign-in?redirect_url=%2Fflyer-drop");
    const h = renderToStaticMarkup(createElement(FlyerSignedOut));
    expect(h).toContain(SEND_MESSAGES.signedOut);
    expect(h).toContain(`href="${FLYER_SIGN_IN_HREF.replace(/&/g, "&amp;")}"`);
  });
});

describe("the photo panel", () => {
  it("6. navigator default unchanged: Add from a flyer → Add program, on the navigator route", () => {
    const h = renderToStaticMarkup(createElement(FlyerDrop, { action: noop }));
    expect(h).toContain("Add from a flyer");
    expect(h).toContain(">Add program<");
    expect(h).toContain('data-flyer-endpoint="/api/flyer-drop"');
  });

  it("7. participant: 'Send to a navigator' on the participant route", () => {
    expect(SEND_LABEL).toBe("Send to a navigator");
    expect(PARTICIPANT_ENDPOINT).toBe("/api/flyer-drop/participant");
    const h = renderToStaticMarkup(createElement(FlyerDrop, { action: noop, endpoint: PARTICIPANT_ENDPOINT, submitLabel: SEND_LABEL, title: "Send a flyer", intro: "x" }));
    expect(h).toContain(`>${SEND_LABEL}<`);
    expect(h).toContain(`data-flyer-endpoint="${PARTICIPANT_ENDPOINT}"`);
    expect(h).not.toContain(">Add program<");
  });
});

describe("Browse link", () => {
  it("8. Lance's line, linking to /flyer-drop", () => {
    expect(BROWSE_FLYER_LINE).toBe("Know a paid program that's missing? Send its flyer.");
    const h = renderToStaticMarkup(createElement(BrowseFlyerLink, { enabled: true }));
    expect(h).toContain('href="/flyer-drop"');
    expect(h.replace(/&#x27;/g, "'")).toContain(BROWSE_FLYER_LINE);
  });

  it("9. hidden when the participant switch is off (no dead link)", () => {
    expect(renderToStaticMarkup(createElement(BrowseFlyerLink, { enabled: false }))).toBe("");
  });
});

// Lance, Dec 9: the server always saves conditions as Unknown for a participant, so their form doesn't offer the picker.
describe("conditions picker", () => {
  it("10. participant form: no conditions picker (the note and source fields stay)", () => {
    const h = renderToStaticMarkup(
      createElement(FlyerDrop, { action: noop, endpoint: PARTICIPANT_ENDPOINT, submitLabel: SEND_LABEL, title: "Send a flyer", intro: "x", hideConditions: true }),
    );
    expect(h).not.toContain('name="conditionsStatus"');
    expect(h).not.toContain("Are there conditions to get paid?");
    expect(h).toContain('name="conditionsNote"');
    expect(h).toContain('name="conditionsSource"');
  });

  it("11. navigator form unchanged: the picker with its three choices", () => {
    const h = renderToStaticMarkup(createElement(FlyerDrop, { action: noop }));
    expect(h).toContain('name="conditionsStatus"');
    for (const option of ["Unknown", "Reported by someone, not checked", "Confirmed by the program"]) expect(h).toContain(option);
  });

  it("12. the /flyer-drop page turns it off", () => {
    expect(readFileSync("src/app/flyer-drop/page.tsx", "utf8")).toMatch(/<FlyerDrop[^>]*\bhideConditions\b/);
  });
});
