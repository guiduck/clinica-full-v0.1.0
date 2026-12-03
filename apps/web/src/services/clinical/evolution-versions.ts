import type { Prisma } from "@prisma/client";
import { DomainError } from "@/lib/errors/domain-errors";
import { encryptSensitiveValue } from "@/lib/security/encryption";
import type { ClinicalContent } from "@/types/clinical-records";

type EvolutionWrite = { userId: string; patientId: string; appointmentId: string; occurredAt: Date; mood: number | null; payload: ClinicalContent; expectedVersion?: number };

/** Caller holds clinical-ai:<patientId> for the entire mutation and version append. */
export async function writeClinicalEvolutionVersion(tx: Prisma.TransactionClient, input: EvolutionWrite) {
  const { userId, patientId, appointmentId, occurredAt, mood } = input;
  const existing = await tx.clinicalEvolution.findFirst({
    where: { userId, patientId, appointmentId },
    include: { versions: { where: { userId }, orderBy: { version: "desc" }, take: 1 } },
  });
  const currentVersion = existing?.versions[0]?.version ?? 0;
  if (input.expectedVersion !== undefined && input.expectedVersion !== currentVersion) {
    throw new DomainError("VALIDATION", "A evolução foi alterada em outra aba. Recarregue o prontuário antes de salvar para preservar as anotações atuais.");
  }
  let nextVersion = currentVersion + 1;
  if (existing && currentVersion === 0) {
    await tx.clinicalEvolutionVersion.create({ data: { evolutionId: existing.id, userId, version: 1, mood: existing.mood, encryptedPayload: existing.encryptedPayload, createdAt: existing.updatedAt } });
    nextVersion = 2;
  }
  const encryptedPayload = encryptSensitiveValue(input.payload);
  const data = { occurredAt, mood, encryptedPayload };
  const saved = existing
    ? await tx.clinicalEvolution.update({ where: { id: existing.id, userId, patientId, appointmentId }, data })
    : await tx.clinicalEvolution.create({ data: { userId, patientId, appointmentId, ...data } });
  await tx.clinicalEvolutionVersion.create({ data: { evolutionId: saved.id, userId, version: nextVersion, mood, encryptedPayload } });
  return { saved, revision: nextVersion };
}
