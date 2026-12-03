import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/errors/domain-errors";
import { decryptSensitiveValue, encryptSensitiveValue } from "@/lib/security/encryption";
import type { AnamneseDraft, EvolutionDraft } from "@/utils/validators/clinical-drafts";
import { writeClinicalEvolutionVersion } from "./evolution-versions";

type EvolutionPayload = Pick<EvolutionDraft, "free" | "subjective" | "objective" | "assessment" | "plan">;

async function assertPatientOwner(userId: string, patientId: string) {
  const patient = await prisma.patient.findFirst({ where: { id: patientId, userId }, select: { id: true } });
  if (!patient) throw new DomainError("NOT_FOUND", "Paciente não encontrado.");
}

export async function getClinicalRecord(userId: string, patientId: string) {
  await assertPatientOwner(userId, patientId);
  const [anamnesis, evolutions] = await Promise.all([
    prisma.clinicalAnamnesis.findFirst({ where: { userId, patientId } }),
    prisma.clinicalEvolution.findMany({ where: { userId, patientId }, orderBy: { occurredAt: "desc" }, include: { versions: { where: { userId }, orderBy: { version: "desc" }, take: 1, select: { version: true } } } }),
  ]);
  return {
    anamnesis: anamnesis ? decryptSensitiveValue<AnamneseDraft>(anamnesis.encryptedPayload) : {},
    evolutions: evolutions.map((item) => ({
      id: item.id,
      appointmentId: item.appointmentId,
      occurredAt: item.occurredAt.toISOString(),
      mood: item.mood,
      revision: item.versions[0]?.version ?? 0,
      ...decryptSensitiveValue<EvolutionPayload>(item.encryptedPayload),
    })),
  };
}

export async function saveAnamnesis(userId: string, patientId: string, draft: AnamneseDraft) {
  await assertPatientOwner(userId, patientId);
  return prisma.clinicalAnamnesis.upsert({
    where: { patientId },
    update: { encryptedPayload: encryptSensitiveValue(draft), userId },
    create: { userId, patientId, encryptedPayload: encryptSensitiveValue(draft) },
  });
}

export async function saveClinicalEvolution(userId: string, patientId: string, draft: EvolutionDraft) {
  return prisma.$transaction(async (tx) => {
    const patient = await tx.patient.findFirst({ where: { id: patientId, userId }, select: { id: true } });
    if (!patient) throw new DomainError("NOT_FOUND", "Paciente não encontrado.");
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`clinical-ai:${patientId}`}))::text`;
    const appointment = await tx.appointment.findFirst({ where: { id: draft.appointmentId, userId, patientId }, select: { id: true, startsAt: true } });
    if (!appointment) throw new DomainError("NOT_FOUND", "A consulta vinculada não foi encontrada.");
    const payload: EvolutionPayload = { free: draft.free, subjective: draft.subjective, objective: draft.objective, assessment: draft.assessment, plan: draft.plan };
    const { saved, revision } = await writeClinicalEvolutionVersion(tx, { userId, patientId, appointmentId: appointment.id, occurredAt: appointment.startsAt, mood: draft.mood, payload, expectedVersion: draft.expectedVersion });
    return { id: saved.id, appointmentId: saved.appointmentId, occurredAt: saved.occurredAt.toISOString(), mood: saved.mood, revision, ...payload };
  });
}
