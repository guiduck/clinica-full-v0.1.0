import { Queue } from "bullmq/dist/esm/classes/queue";
import type IORedis from "ioredis";
import { createRedisConnection } from "@/services/messages/message-queue";
import { prisma } from "@/lib/prisma";

export const ASSISTANT_QUEUE = "clinica-full-assistant";
const globalQueue = globalThis as unknown as { assistantQueue?: Queue; assistantRedis?: IORedis };
export function getAssistantQueue() {
  if (globalQueue.assistantQueue) return globalQueue.assistantQueue;
  const connection = createRedisConnection(); if (!connection) return null;
  globalQueue.assistantRedis = connection;
  globalQueue.assistantQueue = new Queue(ASSISTANT_QUEUE, { connection });
  return globalQueue.assistantQueue;
}

export async function recoverAssistantJobs() {
  const queue = getAssistantQueue(); if (!queue) return;
  const jobs = await prisma.assistantJob.findMany({ where: { status: "pending", availableAt: { lte: new Date() }, attempts: { lt: 5 } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: 100 });
  for (const job of jobs) {
    const jobId = `assistant-${job.id}`;
    const existing = await queue.getJob(jobId);
    if (existing) { const state = await existing.getState(); if (state === "completed" || state === "failed") await existing.remove(); else continue; }
    await queue.add("process", { id: job.id }, { jobId, attempts: 1, removeOnComplete: true, removeOnFail: { age: 86400, count: 1000 } });
  }
}

export async function closeAssistantQueue() {
  await globalQueue.assistantQueue?.close(); await globalQueue.assistantRedis?.quit();
  globalQueue.assistantQueue = undefined; globalQueue.assistantRedis = undefined;
}
