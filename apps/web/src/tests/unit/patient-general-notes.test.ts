import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getPatientGeneralNotes, savePatientGeneralNotes } from "@/services/clinical/patient-general-notes";
import { decryptSensitiveValue, encryptSensitiveValue } from "@/lib/security/encryption";

const patient = vi.hoisted(() => ({ findFirst: vi.fn(), updateMany: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { patient, $transaction: (run: (transaction: unknown) => unknown) => run({ patient }) } }));
const revision = "2026-12-02T12:00:00.000Z";
const input = { chiefComplaint: "Queixa informada", notes: "Observação do profissional", revision };

describe("patient general notes persistence", () => {
  beforeEach(() => {
    vi.clearAllMocks(); vi.stubEnv("SENSITIVE_DATA_ENCRYPTION_KEY", "a".repeat(64));
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-02T12:05:00.000Z"));
    patient.findFirst.mockResolvedValue({ chiefComplaint: "Queixa anterior", notes: "Nota anterior", encryptedProfileNotes: null, updatedAt: new Date(revision) });
    patient.updateMany.mockResolvedValue({ count: 1 });
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

  it("reads legacy complaint and notes separately without migrating during a read", async () => {
    expect(await getPatientGeneralNotes("owner", "patient")).toEqual({ chiefComplaint: "Queixa anterior", notes: "Nota anterior", revision });
    expect(patient.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "patient", userId: "owner" } }));
    expect(patient.updateMany).not.toHaveBeenCalled();
  });

  it("prefers the protected envelope over legacy plaintext", async () => {
    patient.findFirst.mockResolvedValue({ chiefComplaint: "Legado", notes: "Legado", encryptedProfileNotes: encryptSensitiveValue({ chiefComplaint: "Queixa protegida", notes: "Nota protegida" }), updatedAt: new Date(revision) });
    expect(await getPatientGeneralNotes("owner", "patient")).toEqual({ chiefComplaint: "Queixa protegida", notes: "Nota protegida", revision });
  });

  it("rejects foreign or missing patients before writing", async () => {
    patient.findFirst.mockResolvedValue(null);
    await expect(getPatientGeneralNotes("other", "patient")).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(savePatientGeneralNotes("other", "patient", input)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(patient.updateMany).not.toHaveBeenCalled();
  });

  it("encrypts both fields and clears legacy plaintext only in the scoped compare-and-set", async () => {
    const result = await savePatientGeneralNotes("owner", "patient", input);
    expect(result).toEqual({ ...input, revision: "2026-12-02T12:05:00.000Z" });
    const mutation = patient.updateMany.mock.calls[0][0];
    expect(mutation.where).toEqual({ id: "patient", userId: "owner", updatedAt: new Date(revision) });
    expect(mutation.data).toMatchObject({ chiefComplaint: null, notes: null, updatedAt: new Date(result.revision) });
    expect(mutation.data.encryptedProfileNotes).not.toContain(input.notes);
    expect(decryptSensitiveValue(mutation.data.encryptedProfileNotes)).toEqual({ chiefComplaint: input.chiefComplaint, notes: input.notes });
  });

  it("refuses stale revisions without overwriting existing notes", async () => {
    await expect(savePatientGeneralNotes("owner", "patient", { ...input, revision: "2026-12-01T12:00:00.000Z" })).rejects.toThrow("alterados em outro lugar");
    expect(patient.updateMany).not.toHaveBeenCalled();
  });

  it("does not report success if another writer wins after the initial read", async () => {
    patient.updateMany.mockResolvedValue({ count: 0 });
    await expect(savePatientGeneralNotes("owner", "patient", input)).rejects.toThrow("alterados em outro lugar");
  });

  it("fails closed for corrupted ciphertext instead of exposing a stale fallback", async () => {
    patient.findFirst.mockResolvedValue({ chiefComplaint: "Legado", notes: "Legado", encryptedProfileNotes: "corrupted", updatedAt: new Date(revision) });
    await expect(getPatientGeneralNotes("owner", "patient")).rejects.toMatchObject({ code: "VALIDATION" });
    expect(patient.updateMany).not.toHaveBeenCalled();
  });

  it("rejects invalid input and missing encryption configuration before any write", async () => {
    await expect(savePatientGeneralNotes("owner", "patient", { ...input, notes: "x".repeat(10_001) })).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(savePatientGeneralNotes("owner", "../patient", input)).rejects.toMatchObject({ code: "NOT_FOUND" });
    vi.stubEnv("SENSITIVE_DATA_ENCRYPTION_KEY", "");
    await expect(savePatientGeneralNotes("owner", "patient", input)).rejects.toMatchObject({ code: "CONFIGURATION" });
    expect(patient.updateMany).not.toHaveBeenCalled();
  });
});
