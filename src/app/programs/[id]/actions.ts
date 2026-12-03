"use server";

import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { PUBLIC_PROGRAM_WHERE } from "@/lib/programVisibility";
import { formatPacificDate } from "@/lib/formatPacificDate";
import { hashSubmitter } from "@/lib/reports/hashSubmitter";
import { submitReport, type SubmitDeps } from "@/lib/reports/submitReport";
import type { ReportErrors } from "@/lib/reports/validateReportInput";

export type ShareReportState =
  | null
  | { kind: "saved"; month: string; answer: "yes" | "no" | "unknown" }
  | { kind: "duplicate"; values: ShareValues }
  | { kind: "errors"; errors: ReportErrors; values: ShareValues }
  | { kind: "message"; message: string; values: ShareValues };

type ShareValues = { month: string; year: string; job: string };

const COOKIE = "rr_reporter";
const ONE_YEAR_S = 60 * 60 * 24 * 365;

const deps: SubmitDeps = {
  db: {
    // Same visibility rule as the public pages: only a publicly listed program can take reports.
    programIsActive: async (id) => (await prisma.program.count({ where: { id, ...PUBLIC_PROGRAM_WHERE } })) > 0,
    lastSubmittedAt: async (programId, submitterHash) =>
      (
        await prisma.outcomeReport.findFirst({
          where: { programId, submitterHash },
          orderBy: { createdAt: "desc" },
          select: { createdAt: true },
        })
      )?.createdAt ?? null,
    create: (data) => prisma.outcomeReport.create({ data, select: { id: true } }),
  },
};

// Anonymous browser id: reuse a valid cookie, otherwise issue a new random one. Only its hash is stored.
async function submitterHash(): Promise<string> {
  const store = await cookies();
  const existing = store.get(COOKIE)?.value;
  if (existing) {
    try {
      return hashSubmitter(existing);
    } catch {
      // Malformed cookie: replace it below.
    }
  }
  const id = randomUUID();
  store.set(COOKIE, id, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: ONE_YEAR_S });
  return hashSubmitter(id);
}

function field(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v : "";
}

export async function shareReportAction(_prev: ShareReportState, formData: FormData): Promise<ShareReportState> {
  const month = field(formData, "month");
  const year = field(formData, "year");
  const job = field(formData, "jobWithin90Days");
  const raw = {
    programId: field(formData, "programId"),
    // Two selects become one "YYYY-MM"; a missing part fails validation.
    exitMonth: month && year ? `${year}-${month}` : "",
    jobWithin90Days: job,
  };

  try {
    const result = await submitReport(deps, raw, await submitterHash(), new Date());
    if (result.ok) {
      revalidatePath("/navigator");
      return { kind: "saved", month: formatPacificDate(result.data.exitDate, "month"), answer: result.data.jobWithin90Days };
    }
    // Every non-saved result echoes the answers back so the form keeps them.
    const values = { month, year, job };
    if ("duplicate" in result) return { kind: "duplicate", values };
    if ("errors" in result) return { kind: "errors", errors: result.errors, values };
    if ("notFound" in result) return { kind: "message", message: "This program is no longer listed.", values };
    return { kind: "message", message: "We couldn't save this. Please try again.", values };
  } catch {
    return { kind: "message", message: "Something went wrong saving. Please try again.", values: { month, year, job } };
  }
}
