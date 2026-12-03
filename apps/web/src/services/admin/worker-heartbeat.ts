import { spawn } from "node:child_process";
import { prisma } from "@/lib/prisma";

export const MESSAGE_WORKER_HEARTBEAT = "message-worker";
export const WORKER_HEARTBEAT_MAX_AGE = 60_000;

async function checkBinary(binary: string): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    let child: ReturnType<typeof spawn>;
    try { child = spawn(binary, ["-version"], { windowsHide: true, stdio: "ignore" }); }
    catch { resolve(false); return; }
    const finish = (ready: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ready);
    };
    const timer = setTimeout(() => { try { child.kill(); } catch { /* Resolve safely even if termination fails. */ } finish(false); }, 5000);
    child.once("error", () => finish(false));
    child.once("close", (code) => finish(code === 0));
  });
}

export const checkWorkerFfmpeg = () => checkBinary(process.env.FFMPEG_PATH || "ffmpeg");
export async function checkWorkerAudioTools() {
  const results = await Promise.all([checkWorkerFfmpeg(), checkBinary(process.env.FFPROBE_PATH || "ffprobe")]);
  return results.every(Boolean);
}

export async function publishWorkerHeartbeat(input: { status: "running" | "stopped"; ffmpegReady: boolean; queueReady: boolean }) {
  const data = {
    status: input.status, lastSeenAt: new Date(),
    details: { ffmpegReady: input.ffmpegReady, queueReady: input.queueReady },
  };
  await prisma.serviceHeartbeat.upsert({ where: { key: MESSAGE_WORKER_HEARTBEAT }, create: { key: MESSAGE_WORKER_HEARTBEAT, ...data }, update: data });
}
