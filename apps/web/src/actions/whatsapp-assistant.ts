"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/require-user";
import { getDomainErrorMessage } from "@/lib/errors/domain-errors";
import { disableAssistant, startAssistantPairing } from "@/services/assistant/assistant-binding";
import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/errors/domain-errors";
import { randomUUID } from "node:crypto";

function failure(error: unknown, operation: string) {
  if (error instanceof DomainError) return { ok: false as const, message: getDomainErrorMessage(error) };
  const reference = randomUUID().slice(0, 8);
  let code = "INTERNAL";
  if (error && typeof error === "object" && "code" in error && /^P\d{4}$/.test(String(error.code))) code = String(error.code);
  // Do not log raw exceptions: Prisma and providers may include private input.
  console.error("[whatsapp-assistant]", { operation, reference, code });
  return { ok: false as const, message: `Não foi possível concluir esta etapa. Tente novamente. Se continuar, informe a referência ${reference} ao suporte.` };
}

export async function pairWhatsAppAssistantAction(form: FormData) {
  const user = await requireUser();
  if (form.get("consent") !== "yes") return { ok: false as const, message: "Confirme o uso de WhatsApp e IA para ativar o assistente." };
  try {
    const pairing = await startAssistantPairing(user.id, String(form.get("phone") ?? ""));
    revalidatePath("/configuracoes");
    return { ok: true as const, pairing, message: "Envie o código pelo seu WhatsApp para concluir o vínculo." };
  } catch (error) { return failure(error, "pair"); }
}

export async function disableWhatsAppAssistantAction() {
  const user = await requireUser();
  try {
    await disableAssistant(user.id);
    revalidatePath("/configuracoes");
    return { ok: true as const, message: "Assistente desativado e rascunho descartado." };
  } catch (error) { return failure(error, "disable"); }
}

export async function checkWhatsAppAssistantAction() {
  const user = await requireUser();
  try {
    const assistant = await prisma.whatsAppAssistant.findUnique({ where: { userId: user.id }, select: { enabled: true, verifiedAt: true, phone: true } });
    return { ok: true as const, enabled: assistant?.enabled ?? false, verified: Boolean(assistant?.enabled && assistant.verifiedAt && assistant.phone), phone: assistant?.phone ?? null };
  } catch (error) { return failure(error, "check"); }
}
