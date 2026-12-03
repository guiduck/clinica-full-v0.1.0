import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { encryptSensitiveValue, decryptSensitiveValue } from "@/lib/security/encryption";
import { CLINICAL_AI_CONSENT_VERSION, CLINICAL_INPUT_MAX } from "@/constants/clinical-ai";
import { requireClinicalConsent, saveClinicalConsent } from "@/services/clinical-ai/consent";
import { clinicalHash, collectClinicalSources, sourceHash, validateClinicalSources } from "@/services/clinical-ai/sources";
import { requestClinicalSummary, reviewClinicalSummary, saveClinicalTranscript, deleteClinicalTranscripts } from "@/services/clinical-ai/workspace";
import { clinicalConsentSchema, clinicalSummaryRequestSchema, clinicalSummaryReviewSchema } from "@/utils/validators/clinical-ai";

const db = vi.hoisted(() => {
  const table = () => ({ findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), updateMany: vi.fn(), upsert: vi.fn() });
  const client = () => ({ patient: table(), appointment: table(), clinicalAiConsent: table(), clinicalTranscript: table(), clinicalEvolution: table(), clinicalSummary: table(), clinicalAudioJob: table(), $queryRaw: vi.fn() });
  return { global: client(), tx: client(), enqueue: vi.fn() };
});
vi.mock("@/lib/prisma", () => ({ prisma: { ...db.global, $transaction: (run: (tx: unknown) => unknown) => run(db.tx) } }));
vi.mock("@/services/clinical-ai/summary-queue", () => ({ enqueueClinicalSummary: db.enqueue }));

const occurredAt = new Date("2026-11-30T14:00:00.000Z");
const consentAt = new Date("2026-12-02T12:00:00.000Z");
const content = { overview: "Síntese revisada [S1]", patientReports: "Relato [S1]", professionalObservations: "Não informado nas fontes", recordedPractices: "Não informado nas fontes", agreedNextSteps: "Não informado nas fontes", pointsToClarify: "Não informado nas fontes" };
const selection = { kind: "session" as const, appointmentId: "appointment", periodDays: null };

function transcript(text = "Transcrição bruta para revisão", version = 1) {
  return { id: `transcript-${version}`, appointmentId: "appointment", version, contentHash: clinicalHash(text), appointment: { startsAt: occurredAt } };
}
function evolution() {
  return { id: "evolution", appointmentId: "appointment", occurredAt, mood: null, encryptedPayload: encryptSensitiveValue({ free: "Registro confirmado pelo profissional" }), versions: [{ version: 1 }] };
}
function consent() {
  return { version: CLINICAL_AI_CONSENT_VERSION, transcriptAllowed: true, aiAllowed: true, updatedAt: consentAt };
}

describe("clinical AI source and approval boundaries", () => {
  beforeEach(() => {
    vi.clearAllMocks(); vi.stubEnv("SENSITIVE_DATA_ENCRYPTION_KEY", "b".repeat(64)); vi.stubEnv("OPENAI_API_KEY", "synthetic-only");
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-02T12:10:00.000Z"));
    for (const client of [db.global, db.tx]) {
      client.patient.findFirst.mockResolvedValue({ id: "patient", status: "ativo" });
      client.appointment.findFirst.mockResolvedValue({ id: "appointment" });
      client.clinicalAiConsent.findFirst.mockResolvedValue(consent());
      client.clinicalAiConsent.upsert.mockResolvedValue({});
      client.clinicalTranscript.findMany.mockResolvedValue([transcript()]);
      client.clinicalTranscript.findFirst.mockResolvedValue({ ...transcript(), encryptedText: encryptSensitiveValue("Transcrição bruta para revisão"), source: "manual", deletedAt: null });
      client.clinicalTranscript.create.mockResolvedValue({ id: "created-transcript", version: 2 });
      client.clinicalTranscript.updateMany.mockResolvedValue({ count: 1 });
      client.clinicalEvolution.findMany.mockResolvedValue([]);
      client.clinicalSummary.findMany.mockResolvedValue([]);
      client.clinicalSummary.findFirst.mockResolvedValue(null);
      client.clinicalSummary.create.mockResolvedValue({ id: "summary" });
      client.clinicalSummary.updateMany.mockResolvedValue({ count: 1 });
      client.clinicalAudioJob.updateMany.mockResolvedValue({ count: 1 });
    }
    db.enqueue.mockResolvedValue(true);
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

  it("requires ownership, an active patient and purpose-specific current consent", async () => {
    db.global.patient.findFirst.mockResolvedValueOnce(null);
    await expect(requireClinicalConsent("outsider", "patient", "ai")).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(db.global.clinicalAiConsent.findFirst).not.toHaveBeenCalled();
    db.global.patient.findFirst.mockResolvedValueOnce({ id: "patient", status: "arquivado" });
    await expect(requireClinicalConsent("owner", "patient", "ai")).rejects.toMatchObject({ code: "VALIDATION" });
    db.global.clinicalAiConsent.findFirst.mockResolvedValueOnce({ ...consent(), aiAllowed: false });
    await expect(requireClinicalConsent("owner", "patient", "ai")).rejects.toMatchObject({ code: "VALIDATION" });
    db.global.clinicalAiConsent.findFirst.mockResolvedValueOnce({ ...consent(), aiAllowed: false });
    await expect(requireClinicalConsent("owner", "patient", "transcript")).resolves.toMatchObject({ transcriptAllowed: true });
    db.global.clinicalAiConsent.findFirst.mockResolvedValueOnce({ ...consent(), version: "old" });
    await expect(requireClinicalConsent("owner", "patient", "transcript")).rejects.toMatchObject({ code: "VALIDATION" });
  });

  it("maps consent permissions without sending the UI acknowledgement to Prisma", async () => {
    const acknowledged = clinicalConsentSchema.parse({ transcriptAllowed: true, aiAllowed: true, acknowledged: true });
    await saveClinicalConsent("owner", "patient", acknowledged);
    const mutation = db.tx.clinicalAiConsent.upsert.mock.calls[0][0];
    expect(mutation.create).toMatchObject({ userId: "owner", patientId: "patient", transcriptAllowed: true, aiAllowed: true });
    expect(mutation.create).not.toHaveProperty("acknowledged");
    expect(mutation.update).not.toHaveProperty("acknowledged");
  });

  it("revokes pending outputs without deleting reviewed records or stored transcripts", async () => {
    await saveClinicalConsent("owner", "patient", { transcriptAllowed: true, aiAllowed: false });
    const mutation = db.tx.clinicalSummary.updateMany.mock.calls[0][0];
    expect(mutation.where).toMatchObject({ userId: "owner", patientId: "patient" });
    expect(mutation.where.status.in).not.toContain("reviewed");
    expect(mutation.data).toMatchObject({ status: "canceled", encryptedInput: null, encryptedDraft: null, errorCode: "CONSENT_REVOKED" });
    expect(db.tx.clinicalAudioJob.updateMany).toHaveBeenCalled();
    expect(db.tx.clinicalTranscript.updateMany).not.toHaveBeenCalled();
  });

  it("never feeds raw transcripts into a longitudinal summary", async () => {
    db.global.clinicalEvolution.findMany.mockResolvedValue([evolution()]);
    const session = await collectClinicalSources("owner", "patient", selection);
    db.global.clinicalSummary.findMany.mockResolvedValue([{ id: "reviewed", appointmentId: "appointment", appointment: { startsAt: occurredAt }, sourceHash: sourceHash(session.map((row) => row.ref)), encryptedReviewed: encryptSensitiveValue(content) }]);
    const sources = await collectClinicalSources("owner", "patient", { kind: "longitudinal", periodDays: 30 }, true);
    expect(sources.map((row) => row.ref.type).sort()).toEqual(["evolution", "reviewed_summary"]);
    expect(JSON.stringify(sources)).not.toContain("Transcrição bruta para revisão");
    expect(sources.some((row) => row.text?.includes("Registro confirmado pelo profissional"))).toBe(true);
    expect(sources.some((row) => row.text?.includes("Síntese revisada"))).toBe(true);
    expect(db.global.clinicalTranscript.findFirst).not.toHaveBeenCalled();
    for (const query of [db.global.clinicalTranscript.findMany, db.global.clinicalEvolution.findMany, db.global.clinicalSummary.findMany]) expect(query).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ userId: "owner", patientId: "patient" }) }));
  });

  it("omits reviewed summaries whose underlying session source has changed", async () => {
    const previous = await collectClinicalSources("owner", "patient", selection);
    db.global.clinicalSummary.findMany.mockResolvedValue([{ id: "reviewed", appointmentId: "appointment", appointment: { startsAt: occurredAt }, sourceHash: sourceHash(previous.map((row) => row.ref)), encryptedReviewed: encryptSensitiveValue(content) }]);
    db.global.clinicalTranscript.findMany.mockResolvedValue([transcript("Versão corrigida", 2)]);
    expect(await collectClinicalSources("owner", "patient", { kind: "longitudinal", periodDays: null }, true)).toEqual([]);
  });

  it("supports reusing the request-local source snapshot without extra database queries", async () => {
    const snapshot: Awaited<ReturnType<typeof import("@/services/clinical-ai/sources").loadClinicalSourceState>> = [[transcript()], [], []];
    const first = await collectClinicalSources("owner", "patient", selection, false, db.tx as never, snapshot);
    const second = await collectClinicalSources("owner", "patient", selection, false, db.tx as never, snapshot);
    expect(sourceHash(first.map((row) => row.ref))).toBe(sourceHash(second.map((row) => row.ref)));
    expect(db.tx.clinicalTranscript.findMany).not.toHaveBeenCalled();
    expect(db.tx.clinicalEvolution.findMany).not.toHaveBeenCalled();
    expect(db.tx.clinicalSummary.findMany).not.toHaveBeenCalled();
  });

  it("rejects empty or oversized source sets instead of silently truncating", () => {
    expect(() => validateClinicalSources([])).toThrow("Adicione uma transcrição");
    const source = { ref: { key: "S1", type: "transcript" as const, id: "source", appointmentId: "appointment", date: occurredAt.toISOString(), version: 1, hash: "hash" }, text: "x".repeat(CLINICAL_INPUT_MAX + 1) };
    expect(() => validateClinicalSources([source])).toThrow("não será cortado");
    expect(source.text.length).toBe(CLINICAL_INPUT_MAX + 1);
  });

  it("creates summary input from sources read under the patient transaction lock", async () => {
    db.global.clinicalTranscript.findMany.mockResolvedValue([transcript("Texto antigo", 1)]);
    db.tx.clinicalTranscript.findMany.mockResolvedValue([transcript("Texto atual", 2)]);
    db.tx.clinicalTranscript.findFirst.mockResolvedValue({ encryptedText: encryptSensitiveValue("Texto atual") });
    await requestClinicalSummary("owner", "patient", selection);
    expect(db.tx.clinicalTranscript.findMany).toHaveBeenCalled();
    expect(db.tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(db.tx.clinicalTranscript.findMany.mock.invocationCallOrder[0]);
    const data = db.tx.clinicalSummary.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ userId: "owner", patientId: "patient", appointmentId: "appointment", consentUpdatedAt: consentAt });
    expect(JSON.stringify(decryptSensitiveValue(data.encryptedInput))).toContain("Texto atual");
    expect(JSON.stringify(decryptSensitiveValue(data.encryptedInput))).not.toContain("Texto antigo");
  });

  it("does not queue stale material after it was removed while the request waited for the lock", async () => {
    db.tx.clinicalTranscript.findMany.mockResolvedValue([]);
    await expect(requestClinicalSummary("owner", "patient", selection)).rejects.toMatchObject({ code: "VALIDATION" });
    expect(db.tx.clinicalSummary.create).not.toHaveBeenCalled(); expect(db.enqueue).not.toHaveBeenCalled();
  });

  it("deduplicates an identical active request without creating another billable job", async () => {
    const sources = await collectClinicalSources("owner", "patient", selection, false, db.tx as never);
    db.tx.clinicalSummary.findFirst.mockResolvedValue({ id: "existing", sourceHash: sourceHash(sources.map((row) => row.ref)), periodDays: null });
    expect(await requestClinicalSummary("owner", "patient", selection)).toEqual({ id: "existing" });
    expect(db.tx.clinicalSummary.create).not.toHaveBeenCalled(); expect(db.enqueue).toHaveBeenCalledWith("existing");
  });

  it("blocks a new request if its authorization changed while waiting for the lock", async () => {
    db.tx.clinicalAiConsent.findFirst.mockResolvedValue({ ...consent(), updatedAt: new Date(consentAt.getTime() + 1) });
    await expect(requestClinicalSummary("owner", "patient", selection)).rejects.toThrow("autorizações mudaram");
    expect(db.tx.clinicalSummary.create).not.toHaveBeenCalled();
  });

  it("requires explicit generation and review confirmation", () => {
    expect(clinicalSummaryRequestSchema.safeParse({ ...selection, confirmed: false }).success).toBe(false);
    expect(clinicalSummaryReviewSchema.safeParse({ summaryId: "summary", content, confirmed: false }).success).toBe(false);
    expect(clinicalSummaryReviewSchema.safeParse({ summaryId: "summary", content, confirmed: true }).success).toBe(true);
  });

  it("rejects review of a foreign, revoked or stale draft without changing professional records", async () => {
    await expect(reviewClinicalSummary("owner", "patient", "foreign", content)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(db.tx.clinicalSummary.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "foreign", userId: "owner", patientId: "patient", status: "draft" } }));
    db.tx.clinicalSummary.findFirst.mockResolvedValue({ id: "summary", kind: "session", appointmentId: "appointment", periodDays: null, sourceHash: "stale", consentUpdatedAt: consentAt });
    await expect(reviewClinicalSummary("owner", "patient", "summary", content)).rejects.toThrow("fontes mudaram");
    expect(db.tx.clinicalSummary.updateMany).not.toHaveBeenCalled();
    expect(db.tx.clinicalEvolution.create).not.toHaveBeenCalled(); expect(db.tx.patient.updateMany).not.toHaveBeenCalled();
  });

  it("approves only the selected summary version under the same patient lock", async () => {
    const sources = await collectClinicalSources("owner", "patient", selection, false, db.tx as never);
    db.tx.clinicalSummary.findFirst.mockResolvedValue({ id: "summary", kind: "session", appointmentId: "appointment", periodDays: null, sourceHash: sourceHash(sources.map((row) => row.ref)), consentUpdatedAt: consentAt });
    await reviewClinicalSummary("owner", "patient", "summary", content);
    const mutation = db.tx.clinicalSummary.updateMany.mock.calls[0][0];
    expect(mutation.where).toEqual({ id: "summary", userId: "owner", patientId: "patient", status: "draft" });
    expect(mutation.data).toMatchObject({ status: "reviewed", encryptedDraft: null, encryptedInput: null });
    expect(decryptSensitiveValue(mutation.data.encryptedReviewed)).toEqual(content);
    expect(db.tx.clinicalEvolution.create).not.toHaveBeenCalled(); expect(db.tx.patient.updateMany).not.toHaveBeenCalled();
  });

  it("does not overwrite a transcript edited in another window", async () => {
    await expect(saveClinicalTranscript("owner", "patient", { appointmentId: "appointment", expectedVersion: 0, source: "manual", text: "Rascunho antigo" })).rejects.toThrow("mudou em outra janela");
    expect(db.tx.clinicalTranscript.create).not.toHaveBeenCalled();
  });

  it("deletes raw transcript text and cancels pending outputs while preserving reviewed records", async () => {
    await deleteClinicalTranscripts("owner", "patient", "appointment");
    expect(db.tx.clinicalTranscript.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: "owner", patientId: "patient", appointmentId: "appointment" }, data: expect.objectContaining({ encryptedText: null }) }));
    const mutation = db.tx.clinicalSummary.updateMany.mock.calls[0][0];
    expect(mutation.where.status.in).not.toContain("reviewed");
    expect(mutation.data).toMatchObject({ status: "canceled", encryptedDraft: null, encryptedInput: null, errorCode: "SOURCE_REMOVED" });
  });
});
