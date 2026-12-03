import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { encryptSensitiveValue } from "@/lib/security/encryption";
import { clinicalHash } from "@/services/clinical-ai/sources";
import { getClinicalSourceEvidence } from "@/services/clinical-ai/source-evidence";
import type { ClinicalSourceRef } from "@/types/clinical-ai";

const db = vi.hoisted(() => ({ patient: vi.fn(), appointment: vi.fn(), transcript: vi.fn(), evolution: vi.fn(), version: vi.fn(), summary: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { patient: { findFirst: db.patient }, appointment: { findFirst: db.appointment }, clinicalTranscript: { findFirst: db.transcript }, clinicalEvolution: { findFirst: db.evolution }, clinicalEvolutionVersion: { findFirst: db.version }, clinicalSummary: { findFirst: db.summary } } }));
const date = "2026-12-02T15:00:00.000Z";
function reference(patch: Partial<ClinicalSourceRef> = {}): ClinicalSourceRef { return { key: "S1", type: "transcript", id: "source", appointmentId: "appointment", date, version: 1, hash: "a".repeat(64), ...patch }; }
const fields = { free: "Relato livre preservado.", subjective: "Percepção descrita.", objective: "Observação registrada.", assessment: "Avaliação original.", plan: "Combinado original." };

describe("exact clinical source evidence", () => {
  beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("SENSITIVE_DATA_ENCRYPTION_KEY", "a".repeat(64)); db.patient.mockResolvedValue({ id: "patient", status: "ativo" }); db.appointment.mockResolvedValue({ id: "appointment" }); db.version.mockResolvedValue(null); });
  afterEach(() => vi.unstubAllEnvs());
  it("rejects malformed references before database reads", async () => {
    for (const input of [null, { ...reference(), version: -1 }, { ...reference(), date: "invalid" }, { ...reference(), hash: "not-a-hash" }, { ...reference(), patientId: "injected-owner" }]) {
      await expect(getClinicalSourceEvidence("owner", "patient", input)).rejects.toMatchObject({ code: "VALIDATION" });
    }
    expect(db.patient).not.toHaveBeenCalled();
  });
  it("checks patient and appointment ownership before reading or decrypting a source", async () => {
    db.patient.mockResolvedValueOnce(null);
    await expect(getClinicalSourceEvidence("other-owner", "patient", reference())).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(db.appointment).not.toHaveBeenCalled(); expect(db.transcript).not.toHaveBeenCalled();
    db.appointment.mockResolvedValueOnce(null);
    await expect(getClinicalSourceEvidence("owner", "other-patient", reference())).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(db.transcript).not.toHaveBeenCalled();
  });
  it("returns only the requested transcript version and verifies its plaintext hash", async () => {
    const text = "Transcrição completa desta versão."; const hash = clinicalHash(text);
    db.transcript.mockResolvedValue({ version: 2, encryptedText: encryptSensitiveValue(text), contentHash: hash, deletedAt: null });
    const ref = reference({ version: 2, hash });
    const result = await getClinicalSourceEvidence("owner", "patient", ref);
    expect(result).toMatchObject({ text, source: ref });
    expect(db.transcript).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "source", userId: "owner", patientId: "patient", appointmentId: "appointment", version: 2, deletedAt: null } }));
    expect(JSON.stringify(result)).not.toContain("encryptedText");
    db.transcript.mockResolvedValue({ version: 2, encryptedText: encryptSensitiveValue("Outro conteúdo."), contentHash: hash, deletedAt: null });
    await expect(getClinicalSourceEvidence("owner", "patient", ref)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
  it("does not return deleted or hash-mismatched transcripts", async () => {
    const encryptedText = encryptSensitiveValue("Fonte protegida.");
    db.transcript.mockResolvedValue({ version: 1, encryptedText, contentHash: "a".repeat(64), deletedAt: new Date() });
    await expect(getClinicalSourceEvidence("owner", "patient", reference())).rejects.toMatchObject({ code: "NOT_FOUND" });
    db.transcript.mockResolvedValue({ version: 1, encryptedText, contentHash: "b".repeat(64), deletedAt: null });
    await expect(getClinicalSourceEvidence("owner", "patient", reference())).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
  it("reads an exact historical SOAP version even after the current version changed", async () => {
    const historical = { version: 2, encryptedPayload: encryptSensitiveValue(fields), mood: null };
    db.evolution.mockResolvedValue({ id: "evolution", encryptedPayload: encryptSensitiveValue({ ...fields, free: "Atualização posterior." }), mood: 9, versions: [{ version: 3 }] });
    db.version.mockResolvedValue(historical);
    const ref = reference({ type: "evolution", id: "evolution", version: 2, hash: clinicalHash([historical.encryptedPayload, null, date]) });
    const result = await getClinicalSourceEvidence("owner", "patient", ref);
    for (const value of Object.values(fields)) expect(result.text).toContain(value);
    expect(result.text).toContain("Humor registrado:\nNão informado.");
    expect(result.text).not.toContain("Atualização posterior.");
    expect(db.version).toHaveBeenCalledWith(expect.objectContaining({ where: { evolutionId: "evolution", userId: "owner", version: 2 } }));
  });
  it("resolves a legacy reference through the preserved first version instead of newer text", async () => {
    const old = { version: 1, encryptedPayload: encryptSensitiveValue(fields), mood: 4 };
    db.evolution.mockResolvedValue({ id: "evolution", encryptedPayload: encryptSensitiveValue({ ...fields, plan: "Plano alterado depois." }), mood: 8, versions: [{ version: 2 }] });
    db.version.mockResolvedValue(old);
    const ref = reference({ type: "evolution", id: "evolution", version: null, hash: clinicalHash([old.encryptedPayload, old.mood, date]) });
    const result = await getClinicalSourceEvidence("owner", "patient", ref);
    expect(result.text).toContain("Combinado original."); expect(result.text).not.toContain("Plano alterado depois.");
    expect(result.source.version).toBeNull();
  });
  it("uses current legacy data only when no history exists and the exact hash still matches", async () => {
    const row = { id: "evolution", encryptedPayload: encryptSensitiveValue(fields), mood: 5, versions: [] };
    db.evolution.mockResolvedValue(row);
    const ref = reference({ type: "evolution", id: "evolution", version: 0, hash: clinicalHash([row.encryptedPayload, row.mood, date]) });
    expect((await getClinicalSourceEvidence("owner", "patient", ref)).text).toContain("Relato livre preservado.");
    await expect(getClinicalSourceEvidence("owner", "patient", { ...ref, hash: "a".repeat(64) })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(getClinicalSourceEvidence("owner", "patient", { ...ref, version: 4 })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
  it("returns all six sections only from an owned reviewed session summary", async () => {
    const content = { overview: "Síntese revisada.", patientReports: "Relatos.", professionalObservations: "Observações.", recordedPractices: "Práticas.", agreedNextSteps: "Combinados.", pointsToClarify: "Lacunas." };
    const encryptedReviewed = encryptSensitiveValue(content);
    db.summary.mockResolvedValue({ status: "reviewed", encryptedReviewed });
    const ref = reference({ type: "reviewed_summary", version: null, hash: clinicalHash(encryptedReviewed) });
    const result = await getClinicalSourceEvidence("owner", "patient", ref);
    for (const value of Object.values(content)) expect(result.text).toContain(value);
    expect(db.summary).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ userId: "owner", patientId: "patient", appointmentId: "appointment", kind: "session", status: "reviewed" }) }));
    db.summary.mockResolvedValue({ status: "draft", encryptedReviewed });
    await expect(getClinicalSourceEvidence("owner", "patient", ref)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
  it("returns a safe encryption error without exposing cipher or key data", async () => {
    const text = "Relato privado de teste."; const encryptedText = encryptSensitiveValue(text);
    db.transcript.mockResolvedValue({ version: 1, encryptedText, contentHash: clinicalHash(text), deletedAt: null });
    vi.stubEnv("SENSITIVE_DATA_ENCRYPTION_KEY", "b".repeat(64));
    await expect(getClinicalSourceEvidence("owner", "patient", reference({ hash: clinicalHash(text) }))).rejects.toMatchObject({ code: "VALIDATION", message: "Não foi possível abrir o registro clínico criptografado." });
  });
});
