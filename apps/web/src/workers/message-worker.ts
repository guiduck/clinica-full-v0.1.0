import { Worker } from "bullmq/dist/esm/classes/worker";
import { loadEnvConfig } from "@next/env";
import { ASSISTANT_QUEUE, closeAssistantQueue, recoverAssistantJobs } from "@/services/assistant/assistant-queue";
import { maintainAssistantJobs, processAssistantJob } from "@/services/assistant/assistant-processor";
import {
  closeMessageQueue,
  createRedisConnection,
  MESSAGE_QUEUE_NAME,
} from "@/services/messages/message-queue";
import {
  processScheduledMessage,
  recoverQueuedMessages,
} from "@/services/messages/scheduled-messages";
import { checkWorkerAudioTools, publishWorkerHeartbeat } from "@/services/admin/worker-heartbeat";
import { CLINICAL_SUMMARY_QUEUE, recoverClinicalSummaries, closeClinicalSummaryQueue } from "@/services/clinical-ai/summary-queue";
import { processClinicalSummary } from "@/services/clinical-ai/summary-processor";
import { CLINICAL_AUDIO_QUEUE, recoverClinicalAudioJobs, maintainClinicalAudioJobs, closeClinicalAudioQueue } from "@/services/clinical-audio/queue";
import { processClinicalAudioJob } from "@/services/clinical-audio/processor";

loadEnvConfig(process.cwd());
const connection = createRedisConnection();

if (!connection) {
  throw new Error("REDIS_URL é obrigatória para iniciar o worker de mensagens.");
}

const worker = new Worker(
  MESSAGE_QUEUE_NAME,
  async (job) => {
    const scheduledMessageId = String(job.data.scheduledMessageId ?? "");
    if (!scheduledMessageId) throw new Error("Job sem scheduledMessageId.");
    return processScheduledMessage(scheduledMessageId);
  },
  {
    connection,
    concurrency: Number(process.env.MESSAGE_WORKER_CONCURRENCY || 5),
  },
);

const assistantWorker = new Worker(ASSISTANT_QUEUE, async (job) => {
  const id = String(job.data.id ?? "");
  if (!id) throw new Error("Job sem id.");
  return processAssistantJob(id);
}, { connection, concurrency: 1, lockDuration: 180_000 });
assistantWorker.on("failed", (job) => console.error("[assistant-worker] job falhou", job?.id));
const clinicalSummaryWorker = new Worker(CLINICAL_SUMMARY_QUEUE, async (job) => {
  const id = String(job.data.id ?? "");
  if (!id) throw new Error("CLINICAL_JOB_ID_MISSING");
  return processClinicalSummary(id);
}, { connection, concurrency: 1, lockDuration: 180_000 });
const clinicalAudioWorker = new Worker(CLINICAL_AUDIO_QUEUE, async (job) => {
  const id = String(job.data.id ?? "");
  if (!id) throw new Error("CLINICAL_AUDIO_ID_MISSING");
  return processClinicalAudioJob(id);
}, { connection, concurrency: 1, lockDuration: 15 * 60_000 });
for (const clinicalWorker of [clinicalSummaryWorker, clinicalAudioWorker]) {
  clinicalWorker.on("error", () => console.error("[clinical-worker] WORKER_CONNECTION_FAILURE"));
  clinicalWorker.on("failed", (job) => console.error("[clinical-worker] JOB_FAILED", job?.id));
}

worker.on("completed", (job) => {
  console.info("[message-worker] job concluído", job.id);
});
worker.on("failed", (job) => {
  console.error("[message-worker] job falhou", job?.id, "JOB_FAILED");
});
worker.on("error", () => console.error("[message-worker] WORKER_CONNECTION_FAILURE"));
assistantWorker.on("error", () => console.error("[assistant-worker] WORKER_CONNECTION_FAILURE"));

let recovering = false;
let ffmpegReady = false;
let recoveryReady = false;
let stopping = false;
let heartbeatInFlight: Promise<void> | null = null;
function heartbeat(): Promise<void> {
  if (heartbeatInFlight) return heartbeatInFlight;
  heartbeatInFlight = (async () => {
    try {
      await publishWorkerHeartbeat({
        status: stopping ? "stopped" : "running", ffmpegReady,
        queueReady: !stopping && recoveryReady && connection!.status === "ready" && worker.isRunning() && assistantWorker.isRunning() && clinicalSummaryWorker.isRunning() && clinicalAudioWorker.isRunning(),
      });
    } catch { console.error("[message-worker] HEARTBEAT_FAILED"); }
  })().finally(() => { heartbeatInFlight = null; });
  return heartbeatInFlight;
}
void checkWorkerAudioTools().then((ready) => { ffmpegReady = ready; return heartbeat(); });
async function recover() {
  if (recovering || stopping) return;
  recovering = true;
  try {
    const count = await recoverQueuedMessages();
    if (count > 0) {
      console.info("[message-worker] mensagens recuperadas", count);
    }
    await maintainAssistantJobs();
    await recoverAssistantJobs();
    await recoverClinicalSummaries();
    await maintainClinicalAudioJobs();
    await recoverClinicalAudioJobs();
    recoveryReady = true;
  } catch {
    recoveryReady = false;
    console.error("[message-worker] RECOVERY_FAILED");
  } finally { recovering = false; await heartbeat(); }
}

void recover();
const recoveryTimer = setInterval(() => { void heartbeat(); void recover(); }, 15_000);

async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  console.info(`[message-worker] encerrando por ${signal}`);
  clearInterval(recoveryTimer);
  const wasPublishing = Boolean(heartbeatInFlight);
  await heartbeat();
  if (wasPublishing) await heartbeat();
  await worker.close();
  await assistantWorker.close();
  await clinicalSummaryWorker.close();
  await clinicalAudioWorker.close();
  await connection!.quit();
  await closeMessageQueue();
  await closeAssistantQueue();
  await closeClinicalSummaryQueue();
  await closeClinicalAudioQueue();
  process.exit(0);
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
