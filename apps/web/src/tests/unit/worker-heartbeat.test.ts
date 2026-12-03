import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkWorkerAudioTools, checkWorkerFfmpeg, publishWorkerHeartbeat } from "@/services/admin/worker-heartbeat";

const deps = vi.hoisted(() => ({ spawn: vi.fn(), upsert: vi.fn() }));
vi.mock("node:child_process", () => ({ spawn: deps.spawn }));
vi.mock("@/lib/prisma", () => ({ prisma: { serviceHeartbeat: { upsert: deps.upsert } } }));

describe("worker heartbeat", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

  it("checks FFmpeg without capturing its output and clears the timeout", async () => {
    vi.useFakeTimers();
    const child = Object.assign(new EventEmitter(), { kill: vi.fn() });
    deps.spawn.mockReturnValue(child);
    const ready = checkWorkerFfmpeg();
    child.emit("close", 0);
    await expect(ready).resolves.toBe(true);
    expect(deps.spawn).toHaveBeenCalledWith("ffmpeg", ["-version"], { windowsHide: true, stdio: "ignore" });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("reports a missing binary safely", async () => {
    const child = Object.assign(new EventEmitter(), { kill: vi.fn() });
    deps.spawn.mockReturnValue(child);
    const ready = checkWorkerFfmpeg();
    child.emit("error", new Error("private path"));
    await expect(ready).resolves.toBe(false);
    deps.spawn.mockImplementationOnce(() => { throw new Error("private path"); });
    await expect(checkWorkerFfmpeg()).resolves.toBe(false);
  });

  it("requires both FFmpeg and FFprobe before reporting audio readiness", async () => {
    vi.useFakeTimers(); vi.stubEnv("FFMPEG_PATH", ""); vi.stubEnv("FFPROBE_PATH", "");
    const ffmpeg = Object.assign(new EventEmitter(), { kill: vi.fn() });
    const ffprobe = Object.assign(new EventEmitter(), { kill: vi.fn() });
    deps.spawn.mockReturnValueOnce(ffmpeg).mockReturnValueOnce(ffprobe);
    const ready = checkWorkerAudioTools();
    ffmpeg.emit("close", 0); ffprobe.emit("close", 0);
    await expect(ready).resolves.toBe(true);
    expect(deps.spawn).toHaveBeenCalledWith("ffmpeg", ["-version"], { windowsHide: true, stdio: "ignore" });
    expect(deps.spawn).toHaveBeenCalledWith("ffprobe", ["-version"], { windowsHide: true, stdio: "ignore" });
    const nextFfmpeg = Object.assign(new EventEmitter(), { kill: vi.fn() });
    const missingFfprobe = Object.assign(new EventEmitter(), { kill: vi.fn() });
    deps.spawn.mockReturnValueOnce(nextFfmpeg).mockReturnValueOnce(missingFfprobe);
    const incomplete = checkWorkerAudioTools();
    nextFfmpeg.emit("close", 0); missingFfprobe.emit("error", new Error("private binary path"));
    await expect(incomplete).resolves.toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("terminates a stalled binary after five seconds", async () => {
    vi.useFakeTimers();
    const child = Object.assign(new EventEmitter(), { kill: vi.fn() });
    deps.spawn.mockReturnValue(child);
    const ready = checkWorkerFfmpeg();
    await vi.advanceTimersByTimeAsync(5000);
    await expect(ready).resolves.toBe(false);
    expect(child.kill).toHaveBeenCalledOnce();
  });

  it("persists only status and safe boolean details on shutdown", async () => {
    await publishWorkerHeartbeat({ status: "stopped", ffmpegReady: true, queueReady: false });
    expect(deps.upsert).toHaveBeenCalledWith({
      where: { key: "message-worker" },
      create: { key: "message-worker", status: "stopped", lastSeenAt: expect.any(Date), details: { ffmpegReady: true, queueReady: false } },
      update: { status: "stopped", lastSeenAt: expect.any(Date), details: { ffmpegReady: true, queueReady: false } },
    });
  });
});
