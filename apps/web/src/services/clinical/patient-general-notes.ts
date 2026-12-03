import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/errors/domain-errors";
import { decryptSensitiveValue, encryptSensitiveValue } from "@/lib/security/encryption";
import type { PatientGeneralNotesView } from "@/types/patient-general-notes";
import { patientGeneralNotesContentSchema, patientGeneralNotesPatientIdSchema, patientGeneralNotesSchema } from "@/utils/validators/patient-general-notes";

const CONFLICT_MESSAGE = "Os dados deste paciente foram alterados em outro lugar. Copie suas alterações e recarregue a página antes de tentar salvar.";

function assertPatientId(patientId: string) {
  if (!patientGeneralNotesPatientIdSchema.safeParse(patientId).success) throw new DomainError("NOT_FOUND", "Paciente não encontrado.");
}

export async function getPatientGeneralNotes(userId: string, patientId: string): Promise<PatientGeneralNotesView> {
  assertPatientId(patientId);
  const patient = await prisma.patient.findFirst({
    where: { id: patientId, userId },
    select: { encryptedProfileNotes: true, chiefComplaint: true, notes: true, updatedAt: true },
  });
  if (!patient) throw new DomainError("NOT_FOUND", "Paciente não encontrado.");
  const revision = patient.updatedAt.toISOString();
  if (!patient.encryptedProfileNotes) return { chiefComplaint: patient.chiefComplaint ?? "", notes: patient.notes ?? "", revision };
  const decoded = patientGeneralNotesContentSchema.safeParse(decryptSensitiveValue<unknown>(patient.encryptedProfileNotes));
  if (!decoded.success) throw new DomainError("VALIDATION", "Não foi possível abrir a queixa e as notas protegidas deste paciente.");
  return { ...decoded.data, revision };
}

export async function savePatientGeneralNotes(userId: string, patientId: string, input: unknown): Promise<PatientGeneralNotesView> {
  assertPatientId(patientId);
  const parsed = patientGeneralNotesSchema.safeParse(input);
  if (!parsed.success) throw new DomainError("VALIDATION", parsed.error.issues[0]?.message ?? "Revise a queixa principal e as notas internas.");
  const { chiefComplaint, notes, revision } = parsed.data;
  const expectedRevision = new Date(revision);
  return prisma.$transaction(async (transaction) => {
    const patient = await transaction.patient.findFirst({ where: { id: patientId, userId }, select: { updatedAt: true } });
    if (!patient) throw new DomainError("NOT_FOUND", "Paciente não encontrado.");
    if (patient.updatedAt.getTime() !== expectedRevision.getTime()) throw new DomainError("VALIDATION", CONFLICT_MESSAGE);
    const updatedAt = new Date(Math.max(Date.now(), expectedRevision.getTime() + 1));
    const result = await transaction.patient.updateMany({
      where: { id: patientId, userId, updatedAt: expectedRevision },
      data: { encryptedProfileNotes: encryptSensitiveValue({ chiefComplaint, notes }), chiefComplaint: null, notes: null, updatedAt },
    });
    if (result.count !== 1) throw new DomainError("VALIDATION", CONFLICT_MESSAGE);
    return { chiefComplaint, notes, revision: updatedAt.toISOString() };
  });
}
