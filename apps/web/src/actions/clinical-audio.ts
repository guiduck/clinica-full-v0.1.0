"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/require-user";
import { getDomainErrorMessage } from "@/lib/errors/domain-errors";
import { cancelClinicalAudio, getClinicalAudioResult, requestClinicalAudio } from "@/services/clinical-audio/requests";

export async function requestClinicalAudioAction(patientId: string, formData: FormData) {
  const user = await requireUser();
  try {
    const result = await requestClinicalAudio(user.id, patientId, { appointmentId: formData.get("appointmentId"), file: formData.get("file"), confirmed: formData.get("confirmed") });
    revalidatePath(`/pacientes/${patientId}`);
    return { ok: true as const, message: "Áudio recebido na fila. A transcrição será um rascunho para você conferir antes de salvar.", ...result };
  } catch (error) { return { ok: false as const, message: getDomainErrorMessage(error, "Não foi possível receber este áudio. Importe a transcrição em texto ou tente novamente.") }; }
}
export async function getClinicalAudioResultAction(patientId: string, jobId: string) {
  const user = await requireUser();
  try { return { ok: true as const, data: await getClinicalAudioResult(user.id, patientId, jobId) }; }
  catch (error) { return { ok: false as const, message: getDomainErrorMessage(error, "Não foi possível carregar o rascunho de transcrição.") }; }
}
export async function cancelClinicalAudioAction(patientId: string, jobId: string) {
  const user = await requireUser();
  try {
    const result = await cancelClinicalAudio(user.id, patientId, jobId);
    revalidatePath(`/pacientes/${patientId}`);
    if (result.wasConsumed) return { ok: true as const, message: "O texto desta transcrição já foi adicionado ao atendimento e foi preservado." };
    return { ok: true as const, message: "Pedido cancelado. Uma chamada já enviada ao provedor pode ter custo; seu resultado não será usado." };
  } catch (error) { return { ok: false as const, message: getDomainErrorMessage(error, "Não foi possível cancelar este pedido.") }; }
}
