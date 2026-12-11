import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { toWaitingRows } from "@/lib/flyer/waitingRows";
import { WaitingFlyers, WAITING_TITLE, WAITING_EMPTY, PARTICIPANT_LABEL } from "@/components/WaitingFlyers";
import { OWN_FLYER_LINE } from "@/lib/flyer/reviewFlyer";

// Flyer Drop v2: "Waiting for you" on /navigator. Oldest first; each row says it came from a participant; a
// navigator's own flyer shows the "another navigator" line instead of Approve (Reject stays: a withdraw).
// Who sent it (a Clerk id) never reaches the page: the rows only carry "mine" or not.
const ME = "user_navigator";
const base = {
  orgName: "Harbor Lights (sample)",
  payType: "hourly" as const,
  payAmountCents: 1850,
  payMaxAmountCents: null,
  payPeriod: null,
  payMilestones: null,
  payItems: [],
  payExtras: [],
  conditionsStatus: "unknown" as const,
};
const PROGRAMS = [
  { ...base, id: "p2", name: "Second Flyer", submittedBy: "user_participant", createdAt: new Date("2026-12-10T19:00:00Z") },
  { ...base, id: "p1", name: "First Flyer", submittedBy: ME, createdAt: new Date("2026-12-10T17:00:00Z") },
];

describe("toWaitingRows", () => {
  it("1. oldest first, with the pay line and the Pacific day it was sent", () => {
    const rows = toWaitingRows(PROGRAMS, ME);
    expect(rows.map((r) => r.id)).toEqual(["p1", "p2"]);
    expect(rows[0]).toMatchObject({ name: "First Flyer", orgName: "Harbor Lights (sample)", pay: expect.stringContaining("18.50"), sentOn: expect.any(String) });
  });

  it("2. marks only the caller's own flyer as mine", () => {
    expect(toWaitingRows(PROGRAMS, ME).map((r) => r.mine)).toEqual([true, false]);
  });

  it("3. no sender id in a row (only 'mine' or not)", () => {
    for (const row of toWaitingRows(PROGRAMS, ME)) {
      expect(Object.keys(row).sort()).toEqual(["id", "mine", "name", "orgName", "pay", "sentOn"]);
      expect(JSON.stringify(row)).not.toContain("user_");
    }
  });
});

describe("WaitingFlyers", () => {
  const action = vi.fn();
  const html = (rows = toWaitingRows(PROGRAMS, ME)) =>
    renderToStaticMarkup(createElement(WaitingFlyers, { rows, approve: () => action, reject: () => action }));

  it("4. the heading, and each row's name, org, pay, participant label and Edit link", () => {
    const h = html();
    expect(WAITING_TITLE).toBe("Waiting for you");
    expect(PARTICIPANT_LABEL).toBe("Submitted by a participant");
    expect(h).toContain(WAITING_TITLE);
    for (const name of ["First Flyer", "Second Flyer"]) expect(h).toContain(name);
    expect(h.split(PARTICIPANT_LABEL).length - 1).toBe(2);
    expect(h).toContain('href="/navigator/programs/p2/edit"');
  });

  it("5. someone else's flyer: Approve and Reject; your own: the 'another navigator' line and Reject only", () => {
    const [mine, theirs] = html().split("<li").slice(1); // one piece per row, oldest (mine) first
    expect(mine).toContain(OWN_FLYER_LINE);
    expect(mine).not.toContain(">Approve<");
    expect(mine).toContain(">Reject<");
    expect(theirs).toContain(">Approve<");
    expect(theirs).toContain(">Reject<");
  });

  it("6. empty: the plain 'Nothing waiting.' line", () => {
    expect(WAITING_EMPTY).toBe("Nothing waiting.");
    expect(html([])).toContain(WAITING_EMPTY);
  });

  it("7. no Clerk id anywhere in the page", () => {
    expect(html()).not.toContain("user_");
  });
});
