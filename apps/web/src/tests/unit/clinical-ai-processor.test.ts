import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { encryptSensitiveValue, decryptSensitiveValue } from "@/lib/security/encryption";
import { sourceHash } from "@/services/clinical-ai/sources";
import { processClinicalSummary } from "@/services/clinical-ai/summary-processor";
import { enqueueClinicalSummary, recoverClinicalSummaries, closeClinicalSummaryQueue } from "@/services/clinical-ai/summary-queue";

const deps = vi.hoisted(() => ({
  summary: { findUnique: vi.fn(), updateMany: vi.fn(), findMany: vi.fn() },
  patientUpdate: vi.fn(), evolutionCreate: vi.fn(), consent: vi.fn(), collect: vi.fn(), tracked: vi.fn(), fetch: vi.fn(),
  queue: { getJob: vi.fn(), add: vi.fn(), on: vi.fn(), close: vi.fn() }, redis: { on: vi.fn(), quit: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: { clinicalSummary: deps.summary, patient: { update: deps.patientUpdate }, clinicalEvolution: { create: deps.evolutionCreate } } }));
vi.mock("@/services/clinical-ai/consent", () => ({ requireClinicalConsent: deps.consent }));
vi.mock("@/services/clinical-ai/sources", async (importOriginal) => ({ ...await importOriginal<typeof import("@/services/clinical-ai/sources")>(), collectClinicalSources: deps.collect }));
vi.mock("@/services/ai/tracked-openai-request", () => ({ trackedOpenAiRequest: deps.tracked }));
vi.mock("@/services/messages/message-queue", () => ({ createRedisConnection: () => deps.redis }));
vi.mock("bullmq/dist/esm/classes/queue", () => ({ Queue: class { getJob = deps.queue.getJob; add = deps.queue.add; on = deps.queue.on; close = deps.queue.close; } }));

const consentAt = new Date("2026-12-02T12:00:00.000Z");
const sourceRef = { key: "S1", type: "transcript" as const, id: "transcript", appointmentId: "appointment", date: "2026-11-30T14:00:00.000Z", version: 1, hash: "source-content-hash" };
const content = { overview: "Relato organizado [S1]", patientReports: "Relato informado [S1]", professionalObservations: "Não informado nas fontes", recordedPractices: "Não informado nas fontes", agreedNextSteps: "Não informado nas fontes", pointsToClarify: "Não informado nas fontes" };
let status: string;
let storedDraft: string | null;
let row: { id: string; userId: string; patientId: string; appointmentId: string; kind: string; periodDays: null; consentUpdatedAt: Date; sourceSnapshot: typeof sourceRef[]; sourceHash: string; encryptedInput: string; status: string };

function reply(output = content) {
  return Response.json({ output: [{ content: [{ type: "output_text", text: JSON.stringify(output) }] }] });
}
function draftWrites() {
  return deps.summary.updateMany.mock.calls.filter(([mutation]) => mutation.data.status === "draft");
}

describe("clinical summary paid-request boundaries", () => {
  beforeEach(() => {
    vi.clearAllMocks(); vi.stubEnv("SENSITIVE_DATA_ENCRYPTION_KEY", "c".repeat(64)); vi.stubEnv("OPENAI_API_KEY", "synthetic-only");
    status = "queued"; storedDraft = null;
    row = { id: "summary", userId: "owner", patientId: "patient", appointmentId: "appointment", kind: "session", periodDays: null, consentUpdatedAt: consentAt, sourceSnapshot: [sourceRef], sourceHash: sourceHash([sourceRef]), encryptedInput: encryptSensitiveValue([{ source: "S1", text: "Material fictício de atendimento" }]), status: "queued" };
    deps.summary.findUnique.mockImplementation(async (args) => args.select ? { status } : { ...row, status });
    deps.summary.updateMany.mockImplementation(async ({ where, data }) => {
      if (typeof where.status === "string" && where.status !== status) return { count: 0 };
      if (data.status) status = data.status;
      if ("encryptedDraft" in data) storedDraft = data.encryptedDraft;
      return { count: 1 };
    });
    deps.summary.findMany.mockResolvedValue([]);
    deps.consent.mockResolvedValue({ updatedAt: consentAt });
    deps.collect.mockResolvedValue([{ ref: sourceRef }]);
    deps.fetch.mockImplementation(async () => reply()); vi.stubGlobal("fetch", deps.fetch);
    deps.tracked.mockImplementation(async (input) => { const response = await input.request(); return { response, payload: await response.json() }; });
    deps.queue.getJob.mockResolvedValue(null); deps.queue.add.mockResolvedValue({});
  });
  afterEach(async () => { await closeClinicalSummaryQueue(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("saves an encrypted draft with ledger attribution, never a reviewed or professional record", async () => {
    await processClinicalSummary("summary");
    expect(status).toBe("draft"); expect(decryptSensitiveValue(storedDraft!)).toEqual(content);
    expect(deps.tracked).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ source: "clinical_summary", operation: "session_summary", context: { userId: "owner", sourceRef: "summary" } }));
    expect(deps.consent).toHaveBeenCalledWith("owner", "patient", "ai");
    expect(deps.collect).toHaveBeenCalledWith("owner", "patient", expect.objectContaining({ kind: "session", appointmentId: "appointment" }));
    const request = JSON.parse(deps.fetch.mock.calls[0][1].body);
    expect(request.store).toBe(false);
    expect(deps.summary.updateMany.mock.calls.some(([mutation]) => mutation.data.status === "reviewed")).toBe(false);
    expect(deps.patientUpdate).not.toHaveBeenCalled(); expect(deps.evolutionCreate).not.toHaveBeenCalled();
  });

  it("allows only the winning queue claim to reach the provider", async () => {
    deps.summary.findUnique.mockImplementation(async (args) => args.select ? { status: "processing" } : row);
    deps.summary.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 }).mockResolvedValue({ count: 1 });
    await Promise.all([processClinicalSummary("summary"), processClinicalSummary("summary")]);
    expect(deps.tracked).toHaveBeenCalledOnce(); expect(deps.fetch).toHaveBeenCalledOnce();
  });

  it("does not expose a raw database error when the initial lookup fails", async () => {
    deps.summary.findUnique.mockRejectedValueOnce(new Error("postgresql://private-password@host/private-patient-data"));
    await expect(processClinicalSummary("summary")).rejects.toMatchObject({ message: "CLINICAL_QUEUE_UNAVAILABLE" });
    expect(deps.summary.updateMany).not.toHaveBeenCalled(); expect(deps.tracked).not.toHaveBeenCalled(); expect(deps.fetch).not.toHaveBeenCalled();
  });

  it("does not expose a raw database error when the queue claim fails", async () => {
    deps.summary.updateMany.mockRejectedValueOnce(new Error("private Prisma arguments and credentials"));
    await expect(processClinicalSummary("summary")).rejects.toMatchObject({ message: "CLINICAL_QUEUE_UNAVAILABLE" });
    expect(deps.tracked).not.toHaveBeenCalled(); expect(deps.fetch).not.toHaveBeenCalled();
  });

  it("does not start a paid attempt for a stale queued source snapshot", async () => {
    deps.collect.mockResolvedValue([{ ref: { ...sourceRef, hash: "changed" } }]);
    await processClinicalSummary("summary");
    expect(deps.tracked).not.toHaveBeenCalled(); expect(deps.fetch).not.toHaveBeenCalled(); expect(storedDraft).toBeNull();
    expect(deps.summary.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "failed", errorCode: "SOURCE_CHANGED" }) }));
  });

  it("checks source freshness again after ledger start and before fetch", async () => {
    deps.collect.mockResolvedValueOnce([{ ref: sourceRef }]).mockResolvedValue([{ ref: { ...sourceRef, hash: "changed-before-fetch" } }]);
    await processClinicalSummary("summary");
    expect(deps.tracked).toHaveBeenCalledOnce(); expect(deps.fetch).not.toHaveBeenCalled(); expect(storedDraft).toBeNull();
  });

  it("checks authorization again immediately before fetch", async () => {
    deps.consent.mockResolvedValueOnce({ updatedAt: consentAt }).mockResolvedValue({ updatedAt: new Date(consentAt.getTime() + 1) });
    await processClinicalSummary("summary");
    expect(deps.tracked).toHaveBeenCalledOnce(); expect(deps.fetch).not.toHaveBeenCalled(); expect(storedDraft).toBeNull();
  });

  it("discards provider output when authorization changes after dispatch", async () => {
    deps.fetch.mockImplementation(async () => { deps.consent.mockResolvedValue({ updatedAt: new Date(consentAt.getTime() + 1) }); return reply(); });
    await processClinicalSummary("summary");
    expect(deps.fetch).toHaveBeenCalledOnce(); expect(draftWrites()).toHaveLength(0); expect(storedDraft).toBeNull();
  });

  it("cannot restore a draft canceled while the provider request was in flight", async () => {
    deps.fetch.mockImplementation(async () => { status = "canceled"; return reply(); });
    await processClinicalSummary("summary");
    expect(status).toBe("canceled"); expect(storedDraft).toBeNull();
    for (const [mutation] of draftWrites()) expect(mutation.where).toMatchObject({ id: "summary", status: "processing" });
  });

  it("rejects output citing a source outside the authorized snapshot", async () => {
    deps.fetch.mockImplementation(async () => reply({ ...content, overview: "Afirmação [S9]" }));
    await processClinicalSummary("summary");
    expect(status).toBe("failed"); expect(storedDraft).toBeNull(); expect(draftWrites()).toHaveLength(0);
    expect(deps.summary.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({ data: expect.objectContaining({ errorCode: "INVALID_RESPONSE" }) }));
  });

  it("rejects factual sections without a citation instead of saving unsupported prose", async () => {
    deps.fetch.mockImplementation(async () => reply({ ...content, overview: "Afirmação sem fonte" }));
    await processClinicalSummary("summary");
    expect(status).toBe("failed"); expect(storedDraft).toBeNull(); expect(draftWrites()).toHaveLength(0);
  });

  it("does not automatically repeat an attempt whose provider result is unknown", async () => {
    deps.tracked.mockRejectedValue(new Error("private network details"));
    await processClinicalSummary("summary"); await processClinicalSummary("summary");
    expect(status).toBe("failed"); expect(deps.tracked).toHaveBeenCalledOnce(); expect(storedDraft).toBeNull();
    expect(JSON.stringify(deps.summary.updateMany.mock.calls)).not.toContain("private network details");
  });

  it("replaces a retained failed BullMQ job without enabling automatic provider retries", async () => {
    const retained = { getState: vi.fn().mockResolvedValue("failed"), remove: vi.fn().mockResolvedValue(undefined) };
    deps.queue.getJob.mockResolvedValue(retained);
    expect(await enqueueClinicalSummary("summary")).toBe(true);
    expect(retained.remove).toHaveBeenCalledOnce();
    expect(deps.queue.add).toHaveBeenCalledWith("summarize", { id: "summary" }, expect.objectContaining({ jobId: "clinical-summary-summary", attempts: 1 }));
  });

  it("does not enqueue another job when BullMQ already has an active one", async () => {
    const retained = { getState: vi.fn().mockResolvedValue("active"), remove: vi.fn() };
    deps.queue.getJob.mockResolvedValue(retained);
    expect(await enqueueClinicalSummary("summary")).toBe(true);
    expect(retained.remove).not.toHaveBeenCalled(); expect(deps.queue.add).not.toHaveBeenCalled();
  });

  it("fails lost processing results and recovers only queued PostgreSQL rows", async () => {
    status = "processing";
    await recoverClinicalSummaries();
    expect(deps.summary.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ status: "processing" }), data: expect.objectContaining({ status: "failed", errorCode: "RESULT_UNKNOWN", encryptedInput: null }) }));
    expect(deps.summary.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { status: "queued" } }));
    expect(deps.queue.add).not.toHaveBeenCalled(); expect(deps.tracked).not.toHaveBeenCalled();
  });
});
