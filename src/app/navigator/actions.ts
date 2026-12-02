"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getMetadata } from "@/lib/navigatorAuth";
import { reviewReport, type ReviewDeps } from "@/lib/reports/reviewReport";
import { createProgram, updateProgram, type ProgramDeps } from "@/lib/programActions";
import { formDataToRaw } from "@/lib/programFormValues";
import type { ProgramErrors, RawProgramInput } from "@/lib/validateProgramInput";

export type ProgramFormState = null | {
  errors: ProgramErrors;
  values: RawProgramInput;
  message?: string;
};

// Real deps: the role is re-read from Clerk on every call, so direct calls are checked too.
const deps: ProgramDeps = {
  getMetadata,
  db: {
    create: (data) => prisma.program.create({ data, select: { id: true } }),
    update: (id, data) => prisma.program.update({ where: { id }, data }),
    exists: async (id) => (await prisma.program.count({ where: { id } })) > 0,
  },
};

function refresh() {
  revalidatePath("/navigator");
  revalidatePath("/programs");
}

export async function createProgramAction(
  _prev: ProgramFormState,
  formData: FormData,
): Promise<ProgramFormState> {
  const values = formDataToRaw(formData);
  let result;
  try {
    result = await createProgram(deps, values);
  } catch {
    return { errors: {}, values, message: "Something went wrong saving. Please try again." };
  }
  if (result.ok) {
    refresh();
    redirect("/navigator?saved=created");
  }
  if ("forbidden" in result) return { errors: {}, values, message: "You don't have navigator access." };
  if ("notFound" in result) return { errors: {}, values, message: "That program no longer exists." };
  return { errors: result.errors, values };
}

export async function updateProgramAction(
  id: string,
  _prev: ProgramFormState,
  formData: FormData,
): Promise<ProgramFormState> {
  const values = formDataToRaw(formData);
  let result;
  try {
    result = await updateProgram(deps, id, values);
  } catch {
    return { errors: {}, values, message: "Something went wrong saving. Please try again." };
  }
  if (result.ok) {
    refresh();
    revalidatePath(`/programs/${id}`);
    redirect("/navigator?saved=updated");
  }
  if ("forbidden" in result) return { errors: {}, values, message: "You don't have navigator access." };
  if ("notFound" in result) return { errors: {}, values, message: "That program no longer exists." };
  return { errors: result.errors, values };
}

export type ReviewState = null | { message: string };

// Real deps for report review: caller re-read from Clerk on every call; update only while still pending.
const reviewDeps: ReviewDeps = {
  getCaller: async () => {
    const { userId } = await auth();
    if (!userId) return null;
    return { userId, metadata: (await currentUser())?.publicMetadata ?? null };
  },
  db: {
    reviewPending: async (id, data) =>
      (await prisma.outcomeReport.updateMany({ where: { id, status: "pending" }, data })).count,
  },
};

export async function reviewReportAction(
  id: string,
  decision: string,
  _prev: ReviewState,
  formData: FormData,
): Promise<ReviewState> {
  const reason = formData.get("reason");
  let result;
  try {
    result = await reviewReport(reviewDeps, id, decision, typeof reason === "string" ? reason : null, new Date());
  } catch {
    return { message: "Something went wrong saving. Please try again." };
  }
  if (result.ok) {
    // Approval can change public numbers, so refresh every page that shows them.
    revalidatePath("/navigator");
    revalidatePath("/programs");
    revalidatePath("/programs/[id]", "page");
    redirect(`/navigator?saved=${result.status}`);
  }
  if ("forbidden" in result) return { message: "You don't have navigator access." };
  if ("notPending" in result) return { message: "This report was already reviewed or no longer exists." };
  if (result.error === "reason") return { message: "Keep the reason to 500 characters or fewer." };
  return { message: "That action isn't allowed." };
}
