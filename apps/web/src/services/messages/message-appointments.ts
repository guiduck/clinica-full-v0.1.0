import { prisma } from "@/lib/prisma";
import type { MessageAppointmentOption } from "@/types/messages";
import { formatBrazilianDate, formatStatusLabel, formatTime24 } from "@/utils/formatters";

export async function getMessageAppointments(userId: string, patientId: string): Promise<MessageAppointmentOption[]> {
  const appointments = await prisma.appointment.findMany({
    where: {
      userId,
      patientId,
      patient: { userId, status: "ativo" },
      startsAt: { gte: new Date() },
      status: { in: ["agendada", "confirmada", "remarcada", "pendente", "cancelada", "recusada"] },
    },
    select: { id: true, startsAt: true, type: true, status: true },
    orderBy: { startsAt: "asc" },
    take: 20,
  });
  return appointments.map((appointment) => {
    const date = formatBrazilianDate(appointment.startsAt);
    const time = formatTime24(appointment.startsAt);
    return { id: appointment.id, date, time, type: appointment.type, status: appointment.status, label: `${date} · ${time} · ${appointment.type} · ${formatStatusLabel(appointment.status)}` };
  });
}
