"use server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth/require-user";
import { LEGAL_VERSION } from "@/constants/legal";

export async function acceptLegalTermsAction(form: FormData) {
  const user = await requireUser();
  if (form.get("accepted") !== "yes") return;
  await prisma.legalAcceptance.upsert({ where: { userId_version: { userId: user.id, version: LEGAL_VERSION } },
    create: { userId: user.id, version: LEGAL_VERSION }, update: {} });
  redirect("/dashboard");
}
