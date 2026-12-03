"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/require-user";
import { getDomainErrorMessage } from "@/lib/errors/domain-errors";
import { clinicalConsentSchema, clinicalTranscriptSchema, clinicalSummaryRequestSchema, clinicalSummaryReviewSchema } from "@/utils/validators/clinical-ai";
import { getClinicalWorkspace, getClinicalTranscript, saveClinicalTranscript, requestClinicalSummary, reviewClinicalSummary, discardClinicalSummary, deleteClinicalTranscripts } from "@/services/clinical-ai/workspace";
import { saveClinicalConsent } from "@/services/clinical-ai/consent";
import { getClinicalSourceEvidence } from "@/services/clinical-ai/source-evidence";

async function perform<T>(patientId: string, operation: (userId: string) => Promise<T>, message = "Consulta concluída.", mutation = false) {
  const user = await requireUser();
  try {
    const data = await operation(user.id);
    if (mutation) { revalidatePath(`/pacientes/${patientId}`); revalidatePath("/admin"); }
    return { ok: true as const, message, data };
  } catch (error) {
    return { ok: false as const, message: getDomainErrorMessage(error, "Não foi possível concluir a operação. Seu texto não foi substituído. Tente novamente.") };
  }
}

export async function getClinicalWorkspaceAction(patientId: string, appointmentId?: string) {
  return perform(patientId, (userId) => getClinicalWorkspace(userId, patientId, appointmentId));
}
export async function getClinicalSourceAction(patientId: string, reference: unknown) {
  return perform(patientId, (userId) => getClinicalSourceEvidence(userId, patientId, reference));
}
export async function getClinicalTranscriptAction(patientId: string, appointmentId: string, version?: number) {
  if (version !== undefined && (!Number.isInteger(version) || version < 1)) return { ok: false as const, message: "Versão inválida." };
  return perform(patientId, (userId) => getClinicalTranscript(userId, patientId, appointmentId, version));
}
export async function saveClinicalTranscriptAction(patientId: string, input: unknown) {
  const parsed = clinicalTranscriptSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, message: parsed.error.issues[0]?.message ?? "Revise a transcrição." };
  return perform(patientId, (userId) => saveClinicalTranscript(userId, patientId, parsed.data), "Transcrição salva em uma nova versão protegida.", true);
}
export async function saveClinicalConsentAction(patientId: string, input: unknown) {
  const parsed = clinicalConsentSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, message: parsed.error.issues[0]?.message ?? "Revise as autorizações." };
  return perform(patientId, (userId) => saveClinicalConsent(userId, patientId, parsed.data), "Autorizações atualizadas. Revogação interrompe novas operações; uma chamada já enviada ao provedor pode ter custo.", true);
}
export async function requestClinicalSummaryAction(patientId: string, input: unknown) {
  const parsed = clinicalSummaryRequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, message: parsed.error.issues[0]?.message ?? "Revise a solicitação." };
  return perform(patientId, (userId) => requestClinicalSummary(userId, patientId, parsed.data), "Solicitação registrada na fila. O resultado será um rascunho para sua revisão.", true);
}
export async function reviewClinicalSummaryAction(patientId: string, input: unknown) {
  const parsed = clinicalSummaryReviewSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, message: parsed.error.issues[0]?.message ?? "Revise e confirme o conteúdo." };
  return perform(patientId, (userId) => reviewClinicalSummary(userId, patientId, parsed.data.summaryId, parsed.data.content), "Resumo revisado salvo. Versões anteriores foram preservadas.", true);
}
export async function discardClinicalSummaryAction(patientId: string, summaryId: string) {
  return perform(patientId, (userId) => discardClinicalSummary(userId, patientId, summaryId), "Rascunho descartado. Registros já revisados foram preservados.", true);
}
export async function deleteClinicalTranscriptsAction(patientId: string, appointmentId: string, input: { confirmed: true }) {
  if (input?.confirmed !== true) return { ok: false as const, message: "Confirme a remoção do texto das transcrições." };
  return perform(patientId, (userId) => deleteClinicalTranscripts(userId, patientId, appointmentId), "Textos das transcrições removidos. Resumos revisados e registros profissionais foram preservados.", true);
}
