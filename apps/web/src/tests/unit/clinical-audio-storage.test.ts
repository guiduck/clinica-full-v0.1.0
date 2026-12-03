import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanupClinicalAudioObject } from "@/services/clinical-audio/audio-storage";
const deps = vi.hoisted(() => ({ discard: vi.fn(), update: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { clinicalAudioJob: { updateMany: deps.update } } }));
vi.mock("@/services/storage/r2-storage", () => ({ discardUncommittedObject: deps.discard }));

describe("private audio cleanup", () => {
  beforeEach(() => { vi.clearAllMocks(); });
  const job = { id: "job", userId: "owner", storageKey: "clinica-full/audio/owner/patient/object.bin" };
  it("keeps the durable key on storage failure and clears it only after a successful retry", async () => {
    deps.discard.mockRejectedValueOnce(new Error("private storage details")).mockResolvedValueOnce(undefined);
    await cleanupClinicalAudioObject(job);
    expect(deps.update).not.toHaveBeenCalled();
    await cleanupClinicalAudioObject(job);
    expect(deps.update).toHaveBeenCalledWith({ where: { id: "job", userId: "owner", storageKey: job.storageKey }, data: { storageKey: null } });
  });
  it("treats a missing local file as already removed", async () => {
    deps.discard.mockRejectedValue({ code: "ENOENT" });
    await cleanupClinicalAudioObject(job);
    expect(deps.update).toHaveBeenCalledOnce();
  });
});
