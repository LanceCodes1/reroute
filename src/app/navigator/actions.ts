"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getMetadata } from "@/lib/navigatorAuth";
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
