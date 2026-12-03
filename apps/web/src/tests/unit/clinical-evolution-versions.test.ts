import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Prisma } from "@prisma/client";
import { writeClinicalEvolutionVersion } from "@/services/clinical/evolution-versions";

const tx = vi.hoisted(() => ({ clinicalEvolution: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() }, clinicalEvolutionVersion: { create: vi.fn() } }));
vi.mock("@/lib/security/encryption", () => ({ encryptSensitiveValue: (input: unknown) => `cipher:${JSON.stringify(input)}` }));
const input = { userId: "owner", patientId: "patient", appointmentId: "appointment", occurredAt: new Date("2026-12-02"), mood: null, payload: { free: "Registro", subjective: "Relato", objective: "Observação", assessment: "Avaliação", plan: "Combinado" } };
const client = tx as unknown as Prisma.TransactionClient;

describe("immutable clinical evolution versions", () => {
  beforeEach(() => { vi.clearAllMocks(); tx.clinicalEvolution.findFirst.mockResolvedValue(null); tx.clinicalEvolution.create.mockResolvedValue({ id: "evolution" }); tx.clinicalEvolution.update.mockResolvedValue({ id: "evolution" }); });
  it("creates a scoped evolution and its first immutable version without assuming mood", async () => {
    expect(await writeClinicalEvolutionVersion(client, { ...input, expectedVersion: 0 })).toMatchObject({ revision: 1 });
    expect(tx.clinicalEvolution.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: "owner", patientId: "patient", appointmentId: "appointment" } }));
    expect(tx.clinicalEvolution.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ mood: null, userId: "owner", patientId: "patient" }) }));
    expect(tx.clinicalEvolutionVersion.create).toHaveBeenCalledExactlyOnceWith({ data: expect.objectContaining({ evolutionId: "evolution", userId: "owner", version: 1, mood: null }) });
  });
  it("captures unchanged legacy bytes before appending the edited version", async () => {
    const updatedAt = new Date("2026-11-01");
    tx.clinicalEvolution.findFirst.mockResolvedValue({ id: "evolution", mood: 3, encryptedPayload: "original-cipher", updatedAt, versions: [] });
    expect(await writeClinicalEvolutionVersion(client, input)).toMatchObject({ revision: 2 });
    expect(tx.clinicalEvolutionVersion.create).toHaveBeenNthCalledWith(1, { data: { evolutionId: "evolution", userId: "owner", version: 1, mood: 3, encryptedPayload: "original-cipher", createdAt: updatedAt } });
    expect(tx.clinicalEvolutionVersion.create).toHaveBeenNthCalledWith(2, { data: expect.objectContaining({ version: 2, mood: null }) });
    expect(tx.clinicalEvolutionVersion.create.mock.invocationCallOrder[0]).toBeLessThan(tx.clinicalEvolution.update.mock.invocationCallOrder[0]);
    expect(tx.clinicalEvolution.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "evolution", userId: "owner", patientId: "patient", appointmentId: "appointment" } }));
  });
  it("appends without rewriting earlier versions", async () => {
    tx.clinicalEvolution.findFirst.mockResolvedValue({ id: "evolution", versions: [{ version: 7 }] });
    expect(await writeClinicalEvolutionVersion(client, { ...input, expectedVersion: 7 })).toMatchObject({ revision: 8 });
    expect(tx.clinicalEvolutionVersion.create).toHaveBeenCalledExactlyOnceWith({ data: expect.objectContaining({ version: 8 }) });
  });
  it("refuses a stale editor before any mutation", async () => {
    tx.clinicalEvolution.findFirst.mockResolvedValue({ id: "evolution", versions: [{ version: 4 }] });
    await expect(writeClinicalEvolutionVersion(client, { ...input, expectedVersion: 3 })).rejects.toMatchObject({ code: "VALIDATION" });
    expect(tx.clinicalEvolution.update).not.toHaveBeenCalled(); expect(tx.clinicalEvolution.create).not.toHaveBeenCalled(); expect(tx.clinicalEvolutionVersion.create).not.toHaveBeenCalled();
  });
});
