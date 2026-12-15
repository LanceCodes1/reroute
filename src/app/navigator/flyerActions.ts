"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth, currentUser } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { isConfirmed } from "@/lib/lifecycleConfirm";
import { decideWhere, reviewFlyer, type FlyerReviewDeps } from "@/lib/flyer/reviewFlyer";

// Flyer Drop v2: a navigator approves (live) or rejects (retired) a participant's pending flyer. The role is re-read
// from Clerk on every call; only the second-step "Yes" sends confirm=yes. Gate-tested in flyerActionsGate.test.ts.
const deps: FlyerReviewDeps = {
  getCaller: async () => {
    const { userId } = await auth();
    if (!userId) return null;
    return { userId, metadata: (await currentUser())?.publicMetadata ?? null };
  },
  db: {
    decide: async (id, to, callerId) =>
      (await prisma.program.updateMany({ where: decideWhere(id, to, callerId), data: { status: to } })).count,
    findStatus: (id) => prisma.program.findUnique({ where: { id }, select: { status: true, submittedBy: true } }),
  },
};

async function decide(id: string, formData: FormData, decision: "approve" | "reject"): Promise<never> {
  if (!isConfirmed(formData)) redirect("/navigator?saved=unconfirmed");
  let result;
  try {
    result = await reviewFlyer(deps, id, decision);
  } catch {
    result = null;
  }
  if (result?.ok) {
    // Approval changes what the public sees, so refresh the pages that list programs.
    revalidatePath("/navigator");
    revalidatePath("/programs");
    revalidatePath(`/programs/${id}`);
    redirect(`/navigator?saved=${decision === "approve" ? "flyer_approved" : "flyer_rejected"}`);
  }
  if (result && "ownSubmission" in result) redirect("/navigator?saved=flyer_own");
  if (result && "demo" in result) redirect("/navigator?saved=demo_kept");
  redirect("/navigator?saved=failed");
}

export async function approveFlyerAction(id: string, formData: FormData): Promise<void> {
  await decide(id, formData, "approve");
}

export async function rejectFlyerAction(id: string, formData: FormData): Promise<void> {
  await decide(id, formData, "reject");
}
