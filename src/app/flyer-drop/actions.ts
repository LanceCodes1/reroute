"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import type { ProgramFormState } from "@/app/navigator/actions";
import { formDataToRaw } from "@/lib/programFormValues";
import { flyerParticipantsEnabled } from "@/lib/flyer/flyerCap";
import { submitFlyerDraft, type SubmitDeps } from "@/lib/flyer/submitFlyer";

// Flyer Drop v2: a signed-in participant sends their checked draft. Saved as pending (hidden from every public page)
// until a navigator approves it. One send at a time per person on this server. Gate-tested in flyerActionsGate.test.ts.
const sending = new Set<string>();

function deps(): SubmitDeps {
  const { FLYER_DROP_DISABLED, FLYER_DROP_PARTICIPANTS_DISABLED } = process.env;
  return {
    disabled: !flyerParticipantsEnabled({ FLYER_DROP_DISABLED, FLYER_DROP_PARTICIPANTS_DISABLED }),
    getUserId: async () => (await auth()).userId ?? null,
    db: {
      countSentSince: (userId, since) => prisma.program.count({ where: { submittedBy: userId, createdAt: { gte: since } } }),
      countWaiting: (userId) => prisma.program.count({ where: { submittedBy: userId, status: "pending" } }),
      createPending: (data) => prisma.program.create({ data, select: { id: true } }),
    },
    now: () => new Date(),
  };
}

export async function sendFlyerAction(_prev: ProgramFormState, formData: FormData): Promise<ProgramFormState> {
  const values = formDataToRaw(formData);
  let key: string | null = null;
  let result;
  try {
    const d = deps();
    if (!d.disabled) {
      key = await d.getUserId().catch(() => null);
      if (key && sending.has(key)) return { errors: {}, values, message: "Still sending your last flyer. Try again in a moment." };
      if (key) sending.add(key);
    }
    result = await submitFlyerDraft(d, values);
  } catch {
    return { errors: {}, values, message: "Something went wrong sending. Please try again." };
  } finally {
    if (key) sending.delete(key);
  }
  if (result.ok) {
    revalidatePath("/navigator");
    redirect(`/flyer-drop?sent=${result.remaining}`);
  }
  if (result.reason === "invalid") return { errors: result.errors, values };
  return { errors: {}, values, message: result.message };
}
