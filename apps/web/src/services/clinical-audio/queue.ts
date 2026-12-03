import { Queue } from "bullmq/dist/esm/classes/queue";
import type IORedis from "ioredis";
import { prisma } from "@/lib/prisma";
import { createRedisConnection } from "@/services/messages/message-queue";
import { CLINICAL_AUDIO_STALE_MS } from "@/utils/validators/clinical-audio";
import { cleanupClinicalAudioObject } from "./audio-storage";
import { cleanupExpiredClinicalAudioTemp } from "./audio-media";

export const CLINICAL_AUDIO_QUEUE = "clinica-full-clinical-audio";
const scope = globalThis as unknown as { clinicalAudioQueue?: Queue; clinicalAudioRedis?: IORedis };
export function getClinicalAudioQueue() {
  if (scope.clinicalAudioQueue) return scope.clinicalAudioQueue;
  const connection = createRedisConnection();
  if (!connection) return null;
  connection.on("error", () => { /* Raw Redis errors may contain configuration. */ });
  scope.clinicalAudioRedis = connection;
  scope.clinicalAudioQueue = new Queue(CLINICAL_AUDIO_QUEUE, { connection });
  scope.clinicalAudioQueue.on("error", () => { /* Recovery will retry only queued database jobs. */ });
  return scope.clinicalAudioQueue;
}
export async function recoverClinicalAudioJobs() {
  const queue = getClinicalAudioQueue();
  if (!queue) return;
  const jobs = await prisma.clinicalAudioJob.findMany({ where: { status: "queued", storageKey: { not: null } }, orderBy: { createdAt: "asc" }, take: 50, select: { id: true } });
  for (const job of jobs) {
    const jobId = `clinical-audio-${job.id}`;
    const previous = await queue.getJob(jobId);
    if (previous) {
      const state = await previous.getState();
      if (state !== "completed" && state !== "failed") continue;
      await previous.remove();
    }
    await queue.add("transcribe", { id: job.id }, { jobId, attempts: 1, removeOnComplete: true, removeOnFail: { age: 86400, count: 1000 } });
  }
}
export async function maintainClinicalAudioJobs() {
  await cleanupExpiredClinicalAudioTemp().catch(() => undefined);
  const stale = new Date(Date.now() - CLINICAL_AUDIO_STALE_MS);
  await prisma.clinicalAudioJob.updateMany({ where: { status: "processing", startedAt: { lt: stale } }, data: { status: "failed", errorCode: "RESULT_UNKNOWN", completedAt: new Date(), encryptedResult: null } });
  await prisma.clinicalAudioJob.updateMany({ where: { status: "uploading", createdAt: { lt: stale } }, data: { status: "failed", errorCode: "UPLOAD_INCOMPLETE", completedAt: new Date(), encryptedResult: null } });
  const leftovers = await prisma.clinicalAudioJob.findMany({ where: { status: { in: ["draft", "consumed", "failed", "canceled"] }, storageKey: { not: null } }, take: 50, orderBy: { updatedAt: "asc" }, select: { id: true, userId: true, storageKey: true } });
  for (const job of leftovers) {
    try { await cleanupClinicalAudioObject(job); }
    catch { /* Preserve the key on database/storage errors for the next sweep. */ }
  }
}
export async function closeClinicalAudioQueue() {
  await scope.clinicalAudioQueue?.close();
  await scope.clinicalAudioRedis?.quit();
  scope.clinicalAudioQueue = undefined; scope.clinicalAudioRedis = undefined;
}
