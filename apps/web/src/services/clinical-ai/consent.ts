import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/errors/domain-errors";
import { CLINICAL_AI_CONSENT_VERSION } from "@/constants/clinical-ai";
import type { Prisma } from "@prisma/client";

export async function requireClinicalPatient(userId: string, patientId: string, client: Prisma.TransactionClient = prisma) {
  const patient = await client.patient.findFirst({ where: { id: patientId, userId }, select: { id: true, status: true } });
  if (!patient) throw new DomainError("NOT_FOUND", "Paciente não encontrado.");
  return patient;
}

export async function requireClinicalConsent(userId: string, patientId: string, purpose: "transcript" | "ai", client: Prisma.TransactionClient = prisma) {
  const patient = await requireClinicalPatient(userId, patientId, client);
  if (patient.status !== "ativo") throw new DomainError("VALIDATION", "Reative o paciente antes de adicionar material ou processar novas fontes.");
  const consent = await client.clinicalAiConsent.findFirst({ where: { userId, patientId } });
  if (!consent || consent.version !== CLINICAL_AI_CONSENT_VERSION || !consent.transcriptAllowed || (purpose === "ai" && !consent.aiAllowed)) {
    throw new DomainError("VALIDATION", "Registre as autorizações específicas do atendimento antes de continuar. O consentimento do WhatsApp não cobre este recurso.");
  }
  return consent;
}

export async function saveClinicalConsent(userId: string, patientId: string, input: { transcriptAllowed: boolean; aiAllowed: boolean }) {
  await requireClinicalPatient(userId, patientId);
  const permissions = { transcriptAllowed: input.transcriptAllowed, aiAllowed: input.aiAllowed };
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`clinical-ai:${patientId}`}))::text`;
    await tx.clinicalAiConsent.upsert({ where: { patientId }, create: { userId, patientId, version: CLINICAL_AI_CONSENT_VERSION, ...permissions }, update: { version: CLINICAL_AI_CONSENT_VERSION, ...permissions } });
    if (input.transcriptAllowed && input.aiAllowed) return;
    const stopped = { status: "canceled", encryptedInput: null, encryptedDraft: null, completedAt: new Date(), errorCode: "CONSENT_REVOKED" };
    await tx.clinicalSummary.updateMany({ where: { userId, patientId, status: { in: ["queued", "processing", "draft"] } }, data: stopped });
    await tx.clinicalAudioJob.updateMany({ where: { userId, patientId, status: { in: ["uploading", "queued", "processing", "draft"] } }, data: { status: "canceled", encryptedResult: null, completedAt: new Date(), errorCode: "CONSENT_REVOKED" } });
  });
}
