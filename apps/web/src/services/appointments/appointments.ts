import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/errors/domain-errors";
import type { SessionFinishDraft } from "@/utils/validators/clinical-drafts";
import { writeClinicalEvolutionVersion } from "@/services/clinical/evolution-versions";

export async function listAppointments(
  userId: string,
  range?: { start: Date; end: Date },
) {
  return prisma.appointment.findMany({
    where: {
      userId,
      ...(range ? { startsAt: { gte: range.start, lt: range.end } } : {}),
    },
    orderBy: {
      startsAt: "asc"
    },
    include: {
      patient: true,
      notifications: {
        orderBy: {
          createdAt: "desc"
        },
        take: 1
      }
    },
    take: range ? 500 : 100
  });
}

export async function hasAppointmentOverlap(userId: string, startsAt: Date, endsAt: Date, excludeId?: string) {
  const overlap = await prisma.appointment.findFirst({
    where: {
      userId,
      ...(excludeId ? { id: { not: excludeId } } : {}),
      startsAt: {
        lt: endsAt
      },
      endsAt: {
        gt: startsAt
      }
    },
    select: {
      id: true
    }
  });

  return Boolean(overlap);
}

export async function startAppointmentSession(userId: string, appointmentId: string) {
  const appointment = await prisma.appointment.findFirst({
    where: { id: appointmentId, userId },
    select: { id: true, sessionStartedAt: true, sessionEndedAt: true, status: true },
  });

  if (!appointment) {
    throw new DomainError("NOT_FOUND", "Consulta não encontrada.");
  }

  if (["cancelada", "recusada", "realizada"].includes(appointment.status) || appointment.sessionEndedAt) {
    throw new DomainError("VALIDATION", "Esta consulta não pode ser iniciada.");
  }

  if (appointment.sessionStartedAt) return appointment;

  return prisma.appointment.update({
    where: { id: appointment.id, userId, status: { notIn: ["cancelada", "recusada", "realizada"] }, sessionEndedAt: null },
    data: { sessionStartedAt: new Date() },
    select: { id: true, sessionStartedAt: true, status: true },
  });
}

export async function finishAppointmentSession(
  userId: string,
  appointmentId: string,
  draft: SessionFinishDraft,
) {
  const appointment = await prisma.appointment.findFirst({
    where: { id: appointmentId, userId },
    select: { id: true, patientId: true, sessionStartedAt: true, startsAt: true },
  });

  if (!appointment) {
    throw new DomainError("NOT_FOUND", "Consulta não encontrada.");
  }

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`clinical-ai:${appointment.patientId}`}))::text`;
    const current = await tx.appointment.findFirst({ where: { id: appointmentId, userId, patientId: appointment.patientId }, select: { id: true, startsAt: true, sessionStartedAt: true, sessionEndedAt: true, status: true } });
    if (!current) throw new DomainError("NOT_FOUND", "Consulta não encontrada.");
    if (["cancelada", "recusada"].includes(current.status)) throw new DomainError("VALIDATION", "Esta consulta não pode ser finalizada.");
    if (current.sessionEndedAt || current.status === "realizada") throw new DomainError("VALIDATION", "Esta sessão já foi finalizada. Confira o registro no prontuário antes de editar.");
    const hasClinicalContent = draft.mood !== null || [draft.free, draft.subjective, draft.objective, draft.assessment, draft.plan].some((value) => value.trim().length > 0);
    let evolution = null;
    if (hasClinicalContent) {
      const result = await writeClinicalEvolutionVersion(tx, { userId, patientId: appointment.patientId, appointmentId, occurredAt: current.startsAt, mood: draft.mood, expectedVersion: draft.expectedVersion, payload: { free: draft.free, subjective: draft.subjective, objective: draft.objective, assessment: draft.assessment, plan: draft.plan } });
      evolution = result.saved;
    }
    const endedAt = new Date();
    await tx.appointment.update({
      where: { id: appointmentId, userId, patientId: appointment.patientId },
      data: {
        status: "realizada",
        sessionStartedAt: current.sessionStartedAt ?? endedAt,
        sessionEndedAt: endedAt,
      },
    });
    return { evolution, patientId: appointment.patientId };
  });
}
