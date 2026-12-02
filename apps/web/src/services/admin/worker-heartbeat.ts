import { spawn } from "node:child_process";
import { prisma } from "@/lib/prisma";

export const MESSAGE_WORKER_HEARTBEAT = "message-worker";
export const WORKER_HEARTBEAT_MAX_AGE = 60_000;

export async function checkWorkerFfmpeg(): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    let child: ReturnType<typeof spawn>;
    try { child = spawn(process.env.FFMPEG_PATH || "ffmpeg", ["-version"], { windowsHide: true, stdio: "ignore" }); }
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

export async function publishWorkerHeartbeat(input: { status: "running" | "stopped"; ffmpegReady: boolean; queueReady: boolean }) {
  const data = {
    status: input.status, lastSeenAt: new Date(),
    details: { ffmpegReady: input.ffmpegReady, queueReady: input.queueReady },
  };
  await prisma.serviceHeartbeat.upsert({ where: { key: MESSAGE_WORKER_HEARTBEAT }, create: { key: MESSAGE_WORKER_HEARTBEAT, ...data }, update: data });
}
