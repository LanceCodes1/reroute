import { PayType, PayPeriod, ConditionsStatus } from "@/generated/prisma/enums";

export type RawProgramInput = Record<string, string | undefined>;

export type ProgramData = {
  name: string;
  orgName: string;
  area: string | null;
  shortDescription: string | null;
  infoUrl: string | null;
  payType: PayType;
  payAmountCents: number | null;
  payMaxAmountCents: number | null;
  payPeriod: PayPeriod | null;
  payMilestones: number | null;
  payItems: string[];
  payExtras: string[];
  conditionsStatus: ConditionsStatus;
  conditionsNote: string | null;
  conditionsSource: string | null;
  duration: string | null;
};

export type ProgramErrors = Partial<Record<keyof RawProgramInput & string, string>>;

export type ValidationResult =
  | { ok: true; data: ProgramData }
  | { ok: false; errors: ProgramErrors };

const MAX_DOLLARS = 1_000_000;
const MAX_LIST_ITEMS = 10;
const MAX_ITEM_LENGTH = 80;

const PAY_TYPES = Object.values(PayType) as string[];
const PAY_PERIODS = Object.values(PayPeriod) as string[];
const CONDITIONS = Object.values(ConditionsStatus) as string[];

const CASH_TYPES = ["hourly", "per_period", "total", "milestone"];
const RANGE_TYPES = ["hourly", "per_period", "total"];

// Dollars text ("18.50") → integer cents, or null when not a plain money amount.
function dollarsToCents(text: string): number | null {
  const cleaned = text.replace(/^\$/, "").replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const dollars = Number(cleaned);
  if (!Number.isFinite(dollars) || dollars > MAX_DOLLARS) return null;
  return Math.round(dollars * 100);
}

function splitLines(text: string): string[] {
  return text
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
}

// Validates and normalizes raw form text into Program fields; every error is reported at once.
export function validateProgramInput(raw: RawProgramInput): ValidationResult {
  const errors: ProgramErrors = {};
  const get = (k: string) => (raw[k] ?? "").trim();

  const text = (key: string, label: string, max: number, required = false): string | null => {
    const v = get(key);
    if (!v) {
      if (required) errors[key] = `${label} is required.`;
      return null;
    }
    if (v.length > max) {
      errors[key] = `${label} must be ${max} characters or fewer.`;
      return null;
    }
    return v;
  };

  const name = text("name", "Program name", 120, true);
  const orgName = text("orgName", "Organization", 120, true);
  const area = text("area", "Area", 80);
  const shortDescription = text("shortDescription", "Description", 500);
  const duration = text("duration", "Duration", 80);
  const conditionsNote = text("conditionsNote", "Conditions note", 300);
  const conditionsSource = text("conditionsSource", "Conditions source", 200);

  let infoUrl = text("infoUrl", "Info link", 300);
  if (infoUrl) {
    try {
      const u = new URL(infoUrl);
      if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("scheme");
    } catch {
      errors.infoUrl = "Enter a full web address starting with http:// or https://.";
      infoUrl = null;
    }
  }

  const payTypeText = get("payType");
  const payType = PAY_TYPES.includes(payTypeText) ? (payTypeText as PayType) : null;
  if (!payType) errors.payType = "Choose how the program pays.";

  const conditionsText = get("conditionsStatus") || "unknown";
  const conditionsStatus = CONDITIONS.includes(conditionsText)
    ? (conditionsText as ConditionsStatus)
    : null;
  if (!conditionsStatus) errors.conditionsStatus = "Choose a conditions option.";

  let payAmountCents: number | null = null;
  let payMaxAmountCents: number | null = null;
  let payPeriod: PayPeriod | null = null;
  let payMilestones: number | null = null;
  let payItems: string[] = [];
  let payExtras: string[] = [];

  if (payType && CASH_TYPES.includes(payType)) {
    const amountText = get("payAmount");
    if (!amountText) {
      errors.payAmount = "Enter the pay amount in dollars.";
    } else {
      const cents = dollarsToCents(amountText);
      if (cents === null) errors.payAmount = "Enter a dollar amount like 18.50 (no negatives).";
      else if (cents <= 0) errors.payAmount = "Pay must be more than $0.";
      else payAmountCents = cents;
    }

    if (RANGE_TYPES.includes(payType) && get("payMaxAmount")) {
      const max = dollarsToCents(get("payMaxAmount"));
      if (max === null) errors.payMaxAmount = "Enter a dollar amount like 25.00 (no negatives).";
      else if (payAmountCents !== null && max < payAmountCents)
        errors.payMaxAmount = "The top of the range can't be less than the pay amount.";
      else payMaxAmountCents = max;
    }

    if (payType === "per_period") {
      const p = get("payPeriod");
      if (PAY_PERIODS.includes(p)) payPeriod = p as PayPeriod;
      else errors.payPeriod = "Choose how often it pays.";
    }

    if (payType === "milestone") {
      const m = get("payMilestones");
      if (/^\d+$/.test(m) && Number(m) >= 1 && Number(m) <= 100) payMilestones = Number(m);
      else errors.payMilestones = "Enter a whole number of milestones, 1 or more.";
    }

    payExtras = splitLines(raw.payExtras ?? "");
  }

  if (payType === "non_cash") {
    payItems = splitLines(raw.payItems ?? "");
    if (payItems.length === 0) errors.payItems = "List at least one item, one per line.";
  }

  for (const [key, list, label] of [
    ["payItems", payItems, "items"],
    ["payExtras", payExtras, "extras"],
  ] as const) {
    if (errors[key]) continue;
    if (list.length > MAX_LIST_ITEMS) errors[key] = `List at most ${MAX_LIST_ITEMS} ${label}.`;
    else if (list.some((s) => s.length > MAX_ITEM_LENGTH))
      errors[key] = `Each line must be ${MAX_ITEM_LENGTH} characters or fewer.`;
  }

  if (Object.keys(errors).length > 0 || !name || !orgName || !payType || !conditionsStatus) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      name,
      orgName,
      area,
      shortDescription,
      infoUrl,
      payType,
      payAmountCents,
      payMaxAmountCents,
      payPeriod,
      payMilestones,
      payItems,
      payExtras,
      conditionsStatus,
      conditionsNote,
      conditionsSource,
      duration,
    },
  };
}
