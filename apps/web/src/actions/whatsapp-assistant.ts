"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/require-user";
import { getDomainErrorMessage } from "@/lib/errors/domain-errors";
import { disableAssistant, startAssistantPairing } from "@/services/assistant/assistant-binding";

export async function pairWhatsAppAssistantAction(form: FormData) {
  const user = await requireUser();
  if (form.get("consent") !== "yes") return { ok: false as const, message: "Confirme o uso de WhatsApp e IA para ativar o assistente." };
  try {
    const pairing = await startAssistantPairing(user.id, String(form.get("phone") ?? ""));
    revalidatePath("/configuracoes");
    return { ok: true as const, pairing, message: "Envie o código pelo seu WhatsApp para concluir o vínculo." };
  } catch (error) { return { ok: false as const, message: getDomainErrorMessage(error) }; }
}

export async function disableWhatsAppAssistantAction() {
  const user = await requireUser();
  await disableAssistant(user.id);
  revalidatePath("/configuracoes");
  return { ok: true, message: "Assistente desativado e rascunho descartado." };
}
