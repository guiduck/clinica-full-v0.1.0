import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cancelClinicalAudio, getClinicalAudioResult, requestClinicalAudio } from "@/services/clinical-audio/requests";
import { encryptSensitiveValue } from "@/lib/security/encryption";
import { DomainError } from "@/lib/errors/domain-errors";

const deps = vi.hoisted(() => ({ consent: vi.fn(), patient: vi.fn(), appointment: vi.fn(), find: vi.fn(), create: vi.fn(), update: vi.fn(), query: vi.fn(), put: vi.fn(), cleanup: vi.fn(), read: vi.fn() }));
vi.mock("@/lib/prisma", () => {
  const tx = { clinicalAudioJob: { findFirst: deps.find, create: deps.create, updateMany: deps.update }, appointment: { findFirst: deps.appointment }, $queryRaw: deps.query };
  return { prisma: { ...tx, $transaction: (run: (value: unknown) => unknown) => run(tx) } };
});
vi.mock("@/services/clinical-ai/consent", () => ({ requireClinicalConsent: deps.consent, requireClinicalPatient: deps.patient }));
vi.mock("@/services/messages/message-queue", () => ({ getRedisUrl: () => "redis://synthetic" }));
vi.mock("@/services/storage/r2-storage", () => ({ isDocumentStorageConfigured: () => true, createStorageKey: () => "clinica-full/audio/owner/patient/uuid.bin", putPrivateObject: deps.put }));
vi.mock("@/services/clinical-audio/audio-storage", () => ({ cleanupClinicalAudioObject: deps.cleanup }));

const consentAt = new Date("2026-12-02T10:00:00Z");
describe("clinical audio request authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks(); vi.stubEnv("OPENAI_API_KEY", "synthetic"); vi.stubEnv("SENSITIVE_DATA_ENCRYPTION_KEY", "b".repeat(64));
    deps.consent.mockResolvedValue({ updatedAt: consentAt }); deps.patient.mockResolvedValue({ id: "patient" });
    deps.appointment.mockResolvedValue({ id: "appointment", status: "realizada" });
    deps.find.mockResolvedValue(null); deps.create.mockResolvedValue({ id: "job", userId: "owner", storageKey: "clinica-full/audio/owner/patient/uuid.bin" });
    deps.update.mockResolvedValue({ count: 1 }); deps.put.mockResolvedValue(undefined); deps.cleanup.mockResolvedValue(undefined);
    deps.read.mockResolvedValue(new TextEncoder().encode("PRIVATE AUDIO CONTENT").buffer);
  });
  afterEach(() => vi.unstubAllEnvs());
  const input = () => ({ appointmentId: "appointment", confirmed: "yes", file: { name: "private-session.wav", type: "audio/wav", size: 21, arrayBuffer: deps.read } });
  it("requires clinical consent before reading or storing the upload", async () => {
    deps.consent.mockRejectedValue(new DomainError("VALIDATION", "consent required"));
    await expect(requestClinicalAudio("owner", "patient", input())).rejects.toThrow("consent required");
    expect(deps.read).not.toHaveBeenCalled(); expect(deps.create).not.toHaveBeenCalled(); expect(deps.put).not.toHaveBeenCalled();
  });
  it("keeps a durable record before storage and queues only after an encrypted upload", async () => {
    expect(await requestClinicalAudio("owner", "patient", input())).toEqual({ jobId: "job" });
    expect(deps.query).toHaveBeenCalledOnce();
    expect(deps.create.mock.invocationCallOrder[0]).toBeLessThan(deps.put.mock.invocationCallOrder[0]);
    expect(deps.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ userId: "owner", patientId: "patient", appointmentId: "appointment", consentUpdatedAt: consentAt, status: "uploading" }) }));
    const stored = deps.put.mock.calls[0][0].body as Buffer;
    expect(stored.subarray(0, 4).toString()).toBe("CFA1"); expect(stored.includes(Buffer.from("PRIVATE AUDIO CONTENT"))).toBe(false);
    expect(deps.update).toHaveBeenCalledWith(expect.objectContaining({ data: { status: "queued" } }));
  });
  it("rejects concurrent duplicate creation under the shared patient lock", async () => {
    deps.find.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: "previous" });
    await expect(requestClinicalAudio("owner", "patient", input())).rejects.toMatchObject({ code: "DUPLICATE" });
    expect(deps.create).not.toHaveBeenCalled(); expect(deps.put).not.toHaveBeenCalled();
  });
  it("refuses uploads whose authorization changed before the durable creation", async () => {
    deps.consent.mockResolvedValueOnce({ updatedAt: consentAt }).mockResolvedValueOnce({ updatedAt: new Date(consentAt.getTime() + 1) });
    await expect(requestClinicalAudio("owner", "patient", input())).rejects.toMatchObject({ code: "VALIDATION" });
    expect(deps.create).not.toHaveBeenCalled(); expect(deps.put).not.toHaveBeenCalled();
  });
  it("scopes draft reads by user and patient, returning only the requested encrypted result", async () => {
    deps.find.mockResolvedValueOnce({ status: "draft", appointmentId: "appointment", encryptedResult: encryptSensitiveValue({ text: "Private transcript" }), consentUpdatedAt: consentAt });
    expect(await getClinicalAudioResult("owner", "patient", "job")).toEqual({ appointmentId: "appointment", text: "Private transcript" });
    expect(deps.find).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "job", userId: "owner", patientId: "patient" } }));
    deps.find.mockResolvedValueOnce(null);
    await expect(getClinicalAudioResult("intruder", "patient", "job")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
  it("discards an old draft after consent revocation and regrant instead of exposing its text", async () => {
    deps.find.mockResolvedValueOnce({ status: "draft", appointmentId: "appointment", encryptedResult: encryptSensitiveValue({ text: "Private old transcript" }), consentUpdatedAt: new Date(consentAt.getTime() - 1), storageKey: null });
    await expect(getClinicalAudioResult("owner", "patient", "job")).rejects.toMatchObject({ code: "VALIDATION" });
    expect(deps.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "canceled", encryptedResult: null, errorCode: "CONSENT_CHANGED" }) }));
  });
  it("does not cancel or overwrite an already consumed transcript", async () => {
    deps.find.mockResolvedValueOnce({ id: "job", userId: "owner", status: "consumed", storageKey: null });
    expect(await cancelClinicalAudio("owner", "patient", "job")).toEqual({ wasConsumed: true });
    expect(deps.update).not.toHaveBeenCalled();
  });
});
