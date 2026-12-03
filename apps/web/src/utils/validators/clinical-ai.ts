import { z } from "zod";
import { CLINICAL_TRANSCRIPT_MAX } from "@/constants/clinical-ai";

export const clinicalConsentSchema = z.object({ transcriptAllowed: z.boolean(), aiAllowed: z.boolean(), acknowledged: z.literal(true, { errorMap: () => ({ message: "Confirme a finalidade e as autorizações antes de continuar." }) }) }).refine((value) => !value.aiAllowed || value.transcriptAllowed, "Autorize primeiro o armazenamento das fontes do atendimento.");
export const clinicalTranscriptSchema = z.object({
  appointmentId: z.string().min(1, "Selecione uma sessão."),
  audioJobId: z.string().min(1).max(128).optional(),
  expectedVersion: z.number().int().nonnegative(),
  source: z.enum(["manual", "file", "google_meet_manual", "audio"]),
  text: z.string().trim().min(1, "Adicione a transcrição antes de salvar.").max(CLINICAL_TRANSCRIPT_MAX, "A transcrição excede o limite de 200.000 caracteres. Divida o material antes de importar."),
});
const summaryText = z.string().trim().max(6000, "Cada seção aceita até 6.000 caracteres.");
export const clinicalSummaryContentSchema = z.object({ overview: summaryText, patientReports: summaryText, professionalObservations: summaryText, recordedPractices: summaryText, agreedNextSteps: summaryText, pointsToClarify: summaryText }).strict().refine((value) => Object.values(value).some(Boolean), "O resumo não pode ficar vazio.");
export const clinicalSummaryRequestSchema = z.object({ kind: z.enum(["session", "longitudinal"]), appointmentId: z.string().min(1).optional(), periodDays: z.union([z.literal(30), z.literal(90), z.literal(365)]).nullable().default(null), confirmed: z.literal(true, { errorMap: () => ({ message: "Confirme o envio das fontes à IA para esta geração." }) }) }).refine((value) => value.kind !== "session" || Boolean(value.appointmentId), "Selecione a sessão do resumo.");
export const clinicalSummaryReviewSchema = z.object({ summaryId: z.string().min(1), content: clinicalSummaryContentSchema, confirmed: z.literal(true, { errorMap: () => ({ message: "Confirme que revisou o conteúdo antes de aprovar." }) }) });
export type ClinicalSummaryContent = z.infer<typeof clinicalSummaryContentSchema>;
export type ClinicalTranscriptInput = z.infer<typeof clinicalTranscriptSchema>;
