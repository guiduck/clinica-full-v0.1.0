import { beforeEach, describe, expect, it, vi } from "vitest";
import { maintainClinicalAudioJobs, recoverClinicalAudioJobs } from "@/services/clinical-audio/queue";
const deps = vi.hoisted(() => ({ find: vi.fn(), update: vi.fn(), add: vi.fn(), get: vi.fn(), cleanup: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { clinicalAudioJob: { findMany: deps.find, updateMany: deps.update } } }));
vi.mock("@/services/messages/message-queue", () => ({ createRedisConnection: () => ({ on: vi.fn(), quit: vi.fn() }) }));
vi.mock("@/services/clinical-audio/audio-storage", () => ({ cleanupClinicalAudioObject: deps.cleanup }));
vi.mock("@/services/clinical-audio/audio-media", () => ({ cleanupExpiredClinicalAudioTemp: async () => {} }));
vi.mock("bullmq/dist/esm/classes/queue", () => ({ Queue: class { add = deps.add; getJob = deps.get; on() {} close() {} } }));

describe("clinical audio queue recovery", () => {
  beforeEach(() => { vi.clearAllMocks(); deps.get.mockResolvedValue(null); deps.find.mockResolvedValue([]); });
  it("puts only durable IDs in Redis with one attempt and never recovers processing jobs for payment retry", async () => {
    deps.find.mockResolvedValue([{ id: "job" }]);
    await recoverClinicalAudioJobs();
    expect(deps.find).toHaveBeenCalledWith(expect.objectContaining({ where: { status: "queued", storageKey: { not: null } } }));
    expect(deps.add).toHaveBeenCalledWith("transcribe", { id: "job" }, expect.objectContaining({ attempts: 1, jobId: "clinical-audio-job" }));
  });
  it("marks a stale processing job uncertain without paying again and retries terminal artifact cleanup", async () => {
    const leftover = { id: "old", userId: "owner", storageKey: "private-key" };
    deps.find.mockResolvedValue([leftover]);
    await maintainClinicalAudioJobs();
    expect(deps.update).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ status: "processing" }), data: expect.objectContaining({ status: "failed", errorCode: "RESULT_UNKNOWN", encryptedResult: null }) }));
    expect(deps.find).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ status: { in: ["draft", "consumed", "failed", "canceled"] } }) }));
    expect(deps.cleanup).toHaveBeenCalledWith(leftover); expect(deps.add).not.toHaveBeenCalled();
  });
});
