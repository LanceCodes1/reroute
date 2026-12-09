// U40 Build my stack: which program pays which months, as runs ("Months 1–3: A"), so the result says it in words.
// Display only: it reads each month's `source` (and, U46, `alsoFrom` in overlap months) from combineStack and changes
// no numbers. An overlap run names both programs (`also`).
export type PayerSpan = { source: string; from: number; to: number; count: number; also?: string };

export function payerSpans(months: { month: number; source: string; alsoFrom?: { programId: string } }[]): PayerSpan[] {
  const spans: PayerSpan[] = [];
  for (const m of [...months].sort((a, b) => a.month - b.month)) {
    const last = spans.at(-1);
    const also = m.alsoFrom?.programId;
    if (last && last.source === m.source && last.also === also) {
      last.to = m.month;
      last.count += 1;
    } else {
      spans.push({ source: m.source, from: m.month, to: m.month, count: 1, ...(also ? { also } : {}) });
    }
  }
  return spans;
}
