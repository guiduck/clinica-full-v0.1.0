import { describe, expect, it, vi } from "vitest";
import { getMessageAppointments } from "@/services/messages/message-appointments";
const findMany = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ prisma: { appointment: { findMany } } }));

describe("message appointment defaults", () => {
  it("bounds and scopes reads to the authenticated professional and active patient", async () => {
    findMany.mockResolvedValue([{ id: "a", startsAt: new Date("2026-11-20T17:00:00Z"), type: "Sessão individual", status: "agendada" }]);
    const options = await getMessageAppointments("owner", "patient");
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ userId: "owner", patientId: "patient", patient: { userId: "owner", status: "ativo" } }), take: 20, select: { id: true, startsAt: true, type: true, status: true } }));
    expect(options[0]).toMatchObject({ date: "20/11/2026", time: "14:00", type: "Sessão individual" });
  });
});
