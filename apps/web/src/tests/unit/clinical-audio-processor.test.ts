import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { processClinicalAudioJob } from "@/services/clinical-audio/processor";
import { decryptSensitiveValue } from "@/lib/security/encryption";
import { DomainError } from "@/lib/errors/domain-errors";

const deps = vi.hoisted(() => ({ find: vi.fn(), current: vi.fn(), update: vi.fn(), appointment: vi.fn(), consent: vi.fn(), read: vi.fn(), normalize: vi.fn(), cleanup: vi.fn(), track: vi.fn(), fetch: vi.fn(), state: {} as Record<string, unknown> }));
vi.mock("@/lib/prisma", () => ({ prisma: { clinicalAudioJob: { findUnique: deps.find, findFirst: deps.current, updateMany: deps.update }, appointment: { findFirst: deps.appointment } } }));
vi.mock("@/services/clinical-ai/consent", () => ({ requireClinicalConsent: deps.consent }));
vi.mock("@/services/storage/r2-storage", () => ({ readPrivateObject: deps.read }));
vi.mock("@/services/clinical-audio/audio-envelope", () => ({ decryptClinicalAudio: () => Buffer.from("source audio") }));
vi.mock("@/services/clinical-audio/audio-media", () => ({ normalizeClinicalAudio: deps.normalize }));
vi.mock("@/services/clinical-audio/audio-storage", () => ({ cleanupClinicalAudioObject: deps.cleanup }));
vi.mock("@/services/ai/tracked-openai-request", () => ({ trackedOpenAiRequest: deps.track }));

const consentAt = new Date("2026-12-02T10:00:00Z");
describe("durable clinical audio processing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("OPENAI_API_KEY", "synthetic-only"); vi.stubEnv("OPENAI_TRANSCRIPTION_MODEL", "gpt-transcribe"); vi.stubEnv("SENSITIVE_DATA_ENCRYPTION_KEY", "a".repeat(64));
    Object.keys(deps.state).forEach((key) => delete deps.state[key]);
    Object.assign(deps.state, { id: "job", userId: "owner", patientId: "patient", appointmentId: "appointment", status: "queued", consentUpdatedAt: consentAt, storageKey: "clinica-full/audio/owner/patient/encrypted.bin", encryptedResult: null });
    deps.find.mockImplementation(async () => ({ ...deps.state }));
    deps.current.mockImplementation(async () => deps.state.status === "processing" ? { id: "job" } : null);
    deps.update.mockImplementation(async ({ where, data }) => {
      if (where.status && deps.state.status !== where.status) return { count: 0 };
      Object.assign(deps.state, data); return { count: 1 };
    });
    deps.appointment.mockResolvedValue({ id: "appointment" });
    deps.consent.mockResolvedValue({ updatedAt: consentAt });
    deps.read.mockResolvedValue(Buffer.from("encrypted audio"));
    deps.normalize.mockResolvedValue({ bytes: Buffer.from("prepared mp3"), seconds: 1200 });
    deps.cleanup.mockResolvedValue(undefined);
    deps.fetch.mockResolvedValue(Response.json({ text: "Transcrição privada para revisão." }));
    vi.stubGlobal("fetch", deps.fetch);
    deps.track.mockImplementation(async ({ request }) => { const response = await request(); return { response, payload: await response.json() }; });
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  it("claims once before paid work, records the correct cost origin, and stores only an encrypted draft", async () => {
    await processClinicalAudioJob("job");
    expect(deps.state.status).toBe("draft");
    expect(deps.state.encryptedResult).not.toContain("Transcrição privada");
    expect(decryptSensitiveValue(deps.state.encryptedResult as string)).toEqual({ text: "Transcrição privada para revisão." });
    expect(deps.update.mock.invocationCallOrder[0]).toBeLessThan(deps.track.mock.invocationCallOrder[0]);
    expect(deps.track).toHaveBeenCalledWith(expect.objectContaining({ source: "clinical_audio", operation: "transcription", context: { userId: "owner", sourceRef: "job" }, audioSecondsEstimate: 1200 }));
    const body = deps.fetch.mock.calls[0][1].body as FormData;
    expect(body.get("store")).toBeNull(); expect(body.get("chunking_strategy")).toBe("auto");
    expect(deps.cleanup).toHaveBeenCalledOnce();
  });
  it("does not read files or call the provider after a lost atomic claim", async () => {
    deps.update.mockResolvedValueOnce({ count: 0 });
    await processClinicalAudioJob("job");
    expect(deps.read).not.toHaveBeenCalled(); expect(deps.track).not.toHaveBeenCalled();
  });
  it("does not forward raw database errors into BullMQ failedReason", async () => {
    deps.find.mockRejectedValueOnce(new Error("PRIVATE_DATABASE_URL_AND_CREDENTIALS"));
    await expect(processClinicalAudioJob("job")).rejects.toThrow("CLINICAL_AUDIO_DATABASE_UNAVAILABLE");
    expect(deps.read).not.toHaveBeenCalled(); expect(deps.track).not.toHaveBeenCalled();
  });
  it("rejects revoke-and-regrant consent changes before paid work", async () => {
    deps.consent.mockResolvedValue({ updatedAt: new Date(consentAt.getTime() + 1) });
    await processClinicalAudioJob("job");
    expect(deps.state.status).toBe("failed"); expect(deps.read).not.toHaveBeenCalled(); expect(deps.track).not.toHaveBeenCalled();
  });
  it("revalidates consent after conversion before contacting the provider", async () => {
    deps.consent.mockResolvedValueOnce({ updatedAt: consentAt }).mockRejectedValue(new DomainError("VALIDATION", "revoked"));
    await processClinicalAudioJob("job");
    expect(deps.normalize).toHaveBeenCalledOnce(); expect(deps.track).not.toHaveBeenCalled(); expect(deps.state.encryptedResult).toBeNull();
  });
  it("discards a response canceled while the provider was working", async () => {
    deps.fetch.mockImplementation(async () => { deps.state.status = "canceled"; return Response.json({ text: "Must never be saved" }); });
    await processClinicalAudioJob("job");
    expect(deps.state.status).toBe("canceled"); expect(deps.state.encryptedResult).toBeNull();
    expect(deps.fetch).toHaveBeenCalledOnce(); expect(deps.cleanup).toHaveBeenCalledOnce();
  });
  it("does not retry an ambiguous paid request after a network failure", async () => {
    deps.fetch.mockRejectedValue(new DOMException("PRIVATE PROVIDER ERROR", "TimeoutError"));
    await processClinicalAudioJob("job"); await processClinicalAudioJob("job");
    expect(deps.state).toMatchObject({ status: "failed", errorCode: "RESULT_UNKNOWN", encryptedResult: null });
    expect(deps.fetch).toHaveBeenCalledOnce(); expect(JSON.stringify(deps.update.mock.calls)).not.toContain("PRIVATE PROVIDER ERROR");
  });
  it("rejects empty or oversized provider text rather than silently truncating it", async () => {
    deps.fetch.mockResolvedValue(Response.json({ text: "x".repeat(200001) }));
    await processClinicalAudioJob("job");
    expect(deps.state).toMatchObject({ status: "failed", errorCode: "AUDIO_VALIDATION", encryptedResult: null });
  });
});
