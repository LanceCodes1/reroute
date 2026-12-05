// Ari's three tap questions. The browser sends only these fixed values; anything else is "not_sure".
export const TAP_QUESTIONS = [
  {
    key: "money",
    question: "Do you need money coming in this month?",
    options: [
      { value: "this_month", label: "Yes, this month" },
      { value: "can_wait", label: "It can wait a bit" },
      { value: "not_sure", label: "Not sure" },
    ],
  },
  {
    key: "zeroPay",
    question: "Could you go a few months earning $0 while you train?",
    options: [
      { value: "yes", label: "Yes" },
      { value: "short", label: "Only a short while" },
      { value: "no", label: "No" },
      { value: "not_sure", label: "Not sure" },
    ],
  },
  {
    key: "hours",
    question: "How many hours a week can you work?",
    options: [
      { value: "under_20", label: "Under 20" },
      { value: "20_30", label: "About 20 to 30" },
      { value: "30_plus", label: "30 or more" },
      { value: "not_sure", label: "Not sure" },
    ],
  },
] as const;

type Question = (typeof TAP_QUESTIONS)[number];
type ValueOf<K extends Question["key"]> = Extract<Question, { key: K }>["options"][number]["value"];

export interface TapAnswers {
  money: ValueOf<"money">;
  zeroPay: ValueOf<"zeroPay">;
  hours: ValueOf<"hours">;
}

function pick<K extends Question["key"]>(form: FormData, key: K): ValueOf<K> {
  const raw = form.get(key);
  const q = TAP_QUESTIONS.find((x) => x.key === key)!;
  const match = q.options.find((o) => o.value === raw);
  return (match ? match.value : "not_sure") as ValueOf<K>;
}

// Server-side parse: never trusts the form beyond the fixed values.
export function parseTapAnswers(form: FormData): TapAnswers {
  return { money: pick(form, "money"), zeroPay: pick(form, "zeroPay"), hours: pick(form, "hours") };
}

const PHRASES: { [K in keyof TapAnswers]: Record<TapAnswers[K], string> } = {
  money: { this_month: "needs money coming in this month", can_wait: "money can wait a bit", not_sure: "not sure" },
  zeroPay: {
    yes: "could go a few months without pay while training",
    short: "could go only a short while without pay",
    no: "could not go months without pay",
    not_sure: "not sure",
  },
  hours: {
    under_20: "can work under 20 hours a week",
    "20_30": "can work about 20 to 30 hours a week",
    "30_plus": "can work 30 or more hours a week",
    not_sure: "not sure",
  },
};

// Plain phrases sent to Ari. No dollar amounts, so "$0" can only come from the data.
export function answerPhrases(a: TapAnswers): { money: string; zeroPay: string; hours: string } {
  return { money: PHRASES.money[a.money], zeroPay: PHRASES.zeroPay[a.zeroPay], hours: PHRASES.hours[a.hours] };
}

// Numbers Ari may repeat back from the answers: only the hours range that was picked.
export function answerNumbers(a: TapAnswers): number[] {
  return { under_20: [20], "20_30": [20, 30], "30_plus": [30], not_sure: [] }[a.hours];
}
