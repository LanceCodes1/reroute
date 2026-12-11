import { FLYER_SEND_DAILY_CAP, SEND_MESSAGES } from "@/lib/flyer/submitFlyer";

// Flyer Drop v2: the participant page /flyer-drop. Words: Lance's approved wording (Dec 9) unless flagged in the log.
export const PARTICIPANT_ENDPOINT = "/api/flyer-drop/participant";
export const SEND_LABEL = "Send to a navigator";
export const FLYER_PAGE_TITLE = "Send a flyer";
export const BROWSE_FLYER_LINE = "Know a paid program that's missing? Send its flyer.";
export const FLYER_SIGN_IN_HREF = `/sign-in?${new URLSearchParams({ redirect_url: "/flyer-drop" })}`;
// Flagged for Lance's OK (new words): the participant intro.
export const PARTICIPANT_INTRO =
  "Take or choose a photo of a program flyer. AI fills in the form below from what the flyer says. Check every field, then send it to a navigator. It won't show on Reroute until a navigator approves it. The photo isn't kept.";

// After a send the action redirects to /flyer-drop?sent=<left today> (computed on the server). Anything odd in the
// address shows only "Sent…", never a made-up number.
export function sentLines(sent: string | undefined): string[] {
  if (sent === undefined || !/^\d$/.test(sent)) return [SEND_MESSAGES.sent];
  const left = Number(sent);
  if (left > FLYER_SEND_DAILY_CAP - 1) return [SEND_MESSAGES.sent];
  return [SEND_MESSAGES.sent, left === 0 ? SEND_MESSAGES.cap : `You can send ${left} more today.`];
}
