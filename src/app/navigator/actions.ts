"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getMetadata } from "@/lib/navigatorAuth";
import { createProgram, updateProgram, type ProgramDeps } from "@/lib/programActions";
import {
  confirmProgram,
  retireProgram,
  unretireProgram,
  type LifecycleDeps,
  type LifecycleResult,
} from "@/lib/programLifecycle";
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

// Lifecycle deps: soft status changes and a confirm stamp only; there is no delete.
const lifecycleDeps: LifecycleDeps = {
  getMetadata,
  db: {
    exists: deps.db.exists,
    setStatus: (id, status) => prisma.program.update({ where: { id }, data: { status } }),
    setConfirmedAt: (id, at) => prisma.program.update({ where: { id }, data: { lastConfirmedAt: at } }),
  },
};

// A thrown database error becomes the same "couldn't update" banner instead of a 500 page.
async function finish(id: string, run: () => Promise<LifecycleResult>, saved: string): Promise<never> {
  let result: LifecycleResult | null = null;
  try {
    result = await run();
  } catch {
    result = null;
  }
  if (result?.ok) {
    refresh();
    revalidatePath(`/programs/${id}`);
    redirect(`/navigator?saved=${saved}`);
  }
  redirect("/navigator?saved=failed");
}

// Bound to a program id in the list; the role is re-checked inside the core on every call.
export async function retireProgramAction(id: string): Promise<void> {
  await finish(id, () => retireProgram(lifecycleDeps, id), "retired");
}

export async function unretireProgramAction(id: string): Promise<void> {
  await finish(id, () => unretireProgram(lifecycleDeps, id), "unretired");
}

export async function confirmProgramAction(id: string): Promise<void> {
  await finish(id, () => confirmProgram(lifecycleDeps, id, new Date()), "confirmed");
}
