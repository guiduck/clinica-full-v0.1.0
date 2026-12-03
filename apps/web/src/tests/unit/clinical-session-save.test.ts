import { beforeEach, describe, expect, it, vi } from "vitest";
import { finishAppointmentSession, startAppointmentSession } from "@/services/appointments/appointments";
import { saveClinicalEvolution } from "@/services/clinical/clinical-records";
import { sessionFinishDraftSchema } from "@/utils/validators/clinical-drafts";

const deps = vi.hoisted(() => ({ outerAppointment: vi.fn(), start: vi.fn(), patient: vi.fn(), query: vi.fn(), appointment: vi.fn(), finish: vi.fn(), version: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { appointment: { findFirst: deps.outerAppointment, update: deps.start }, $transaction: (run: (tx: unknown) => unknown) => run({ patient: { findFirst: deps.patient }, $queryRaw: deps.query, appointment: { findFirst: deps.appointment, update: deps.finish } }) } }));
vi.mock("@/services/clinical/evolution-versions", () => ({ writeClinicalEvolutionVersion: deps.version }));
vi.mock("@/lib/security/encryption", () => ({ encryptSensitiveValue: vi.fn(), decryptSensitiveValue: vi.fn() }));
const scheduled = { id: "appointment", patientId: "patient", startsAt: new Date("2026-12-02"), sessionStartedAt: null, sessionEndedAt: null, status: "agendada" };

describe("professional clinical session writes", () => {
  beforeEach(() => { vi.clearAllMocks(); deps.outerAppointment.mockResolvedValue(scheduled); deps.appointment.mockResolvedValue(scheduled); deps.patient.mockResolvedValue({ id: "patient" }); deps.version.mockResolvedValue({ saved: { id: "evolution", appointmentId: "appointment", occurredAt: scheduled.startsAt, mood: null }, revision: 1 }); });
  it("finishes without transcript, AI or an invented mood/evolution", async () => {
    const result = await finishAppointmentSession("owner", "appointment", sessionFinishDraftSchema.parse({}));
    expect(result.evolution).toBeNull(); expect(deps.version).not.toHaveBeenCalled();
    expect(deps.finish).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "appointment", userId: "owner", patientId: "patient" }, data: expect.objectContaining({ status: "realizada" }) }));
  });
  it("serializes clinical writes with summary approval and preserves an explicit mood-only report", async () => {
    await finishAppointmentSession("owner", "appointment", sessionFinishDraftSchema.parse({ mood: 7 }));
    expect(deps.query.mock.calls[0][1]).toBe("clinical-ai:patient");
    expect(deps.query.mock.invocationCallOrder[0]).toBeLessThan(deps.version.mock.invocationCallOrder[0]);
    expect(deps.version).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ mood: 7, patientId: "patient", userId: "owner" }));
  });
  it("does not overwrite a finished or canceled session", async () => {
    deps.appointment.mockResolvedValue({ ...scheduled, sessionEndedAt: new Date(), status: "realizada" });
    await expect(finishAppointmentSession("owner", "appointment", sessionFinishDraftSchema.parse({ free: "Outro registro" }))).rejects.toMatchObject({ code: "VALIDATION" });
    deps.appointment.mockResolvedValue({ ...scheduled, status: "cancelada" });
    await expect(finishAppointmentSession("owner", "appointment", sessionFinishDraftSchema.parse({}))).rejects.toMatchObject({ code: "VALIDATION" });
    expect(deps.version).not.toHaveBeenCalled(); expect(deps.finish).not.toHaveBeenCalled();
  });
  it("rejects a foreign appointment before starting a transaction or update", async () => {
    deps.outerAppointment.mockResolvedValue(null);
    await expect(finishAppointmentSession("owner", "foreign", sessionFinishDraftSchema.parse({}))).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(deps.query).not.toHaveBeenCalled(); expect(deps.version).not.toHaveBeenCalled(); expect(deps.finish).not.toHaveBeenCalled();
  });
  it("saves appointment-scoped professional content with the expected version under the shared lock", async () => {
    await saveClinicalEvolution("owner", "patient", { date: "02/12/2026", time: "10:00", appointmentId: "appointment", mood: null, free: "Anotação revisada", subjective: "", objective: "", assessment: "", plan: "", expectedVersion: 0 });
    expect(deps.appointment).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "appointment", userId: "owner", patientId: "patient" } }));
    expect(deps.query.mock.calls[0][1]).toBe("clinical-ai:patient");
    expect(deps.version).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ expectedVersion: 0, payload: expect.objectContaining({ free: "Anotação revisada" }) }));
  });
  it("does not start a session that was already finished", async () => {
    deps.outerAppointment.mockResolvedValue({ ...scheduled, status: "realizada", sessionEndedAt: new Date() });
    await expect(startAppointmentSession("owner", "appointment")).rejects.toMatchObject({ code: "VALIDATION" });
    expect(deps.start).not.toHaveBeenCalled();
  });
});
