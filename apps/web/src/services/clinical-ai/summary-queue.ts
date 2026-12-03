import { Queue } from "bullmq/dist/esm/classes/queue";
import type IORedis from "ioredis";
import { createRedisConnection } from "@/services/messages/message-queue";
import { prisma } from "@/lib/prisma";

export const CLINICAL_SUMMARY_QUEUE = "clinica-full-clinical-summaries";
const globalQueue = globalThis as unknown as { clinicalSummaryQueue?: Queue; clinicalSummaryRedis?: IORedis };
function getQueue() {
  if (globalQueue.clinicalSummaryQueue) return globalQueue.clinicalSummaryQueue;
  const connection = createRedisConnection();
  if (!connection) return null;
  connection.on("error", () => { /* Never log a Redis connection containing credentials. */ });
  globalQueue.clinicalSummaryRedis = connection;
  globalQueue.clinicalSummaryQueue = new Queue(CLINICAL_SUMMARY_QUEUE, { connection });
  globalQueue.clinicalSummaryQueue.on("error", () => { /* Durable queued rows are recovered later. */ });
  return globalQueue.clinicalSummaryQueue;
}
export async function enqueueClinicalSummary(id: string) {
  const queue = getQueue();
  if (!queue) return false;
  const jobId = `clinical-summary-${id}`;
  const existing = await queue.getJob(jobId);
  if (existing) {
    const state = await existing.getState();
    if (state !== "completed" && state !== "failed") return true;
    await existing.remove();
  }
  await queue.add("summarize", { id }, { jobId, attempts: 1, removeOnComplete: true, removeOnFail: { age: 86400, count: 1000 } });
  return true;
}
export async function recoverClinicalSummaries() {
  // A lost HTTP result may already have incurred cost. Never retry it automatically.
  await prisma.clinicalSummary.updateMany({ where: { status: "processing", startedAt: { lt: new Date(Date.now() - 5 * 60_000) } }, data: { status: "failed", encryptedInput: null, errorCode: "RESULT_UNKNOWN", completedAt: new Date() } });
  const rows = await prisma.clinicalSummary.findMany({ where: { status: "queued" }, orderBy: { createdAt: "asc" }, take: 100, select: { id: true } });
  for (const row of rows) await enqueueClinicalSummary(row.id);
}
export async function closeClinicalSummaryQueue() {
  await globalQueue.clinicalSummaryQueue?.close();
  await globalQueue.clinicalSummaryRedis?.quit();
  globalQueue.clinicalSummaryQueue = undefined; globalQueue.clinicalSummaryRedis = undefined;
}
