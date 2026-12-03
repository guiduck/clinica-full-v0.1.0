import { HeadBucketCommand, S3Client } from "@aws-sdk/client-s3";
import Redis from "ioredis";
import { prisma } from "@/lib/prisma";
import { getR2Config } from "@/services/storage/r2-config";
import { isEmailConfigured } from "@/services/email/email-config";
import { getGoogleOAuthConfig } from "@/services/auth/google-oauth";
import { getWhatsAppConfig, isWhatsAppSandbox } from "@/services/notifications/whatsapp-config";
import type { AdminHealthView, ServiceHealthView, ServiceStatus } from "@/types/admin";
import { healthMessage, safeHealthCode, SERVICE_LABELS, SERVICE_STATUSES, type HealthCode, type HealthService } from "./service-health-codes";
import { MESSAGE_WORKER_HEARTBEAT, WORKER_HEARTBEAT_MAX_AGE } from "./worker-heartbeat";

const CHECK_TIMEOUT_MS = 5000;
const CHECK_MAX_AGE_MS = 5 * 60_000;
type Probe = { status: ServiceStatus; code: HealthCode };
type CheckRow = { id: string; service: string; status: string; code: string | null; checkedAt: Date; latencyMs: number | null };
type Heartbeat = { status: string; lastSeenAt: Date; details: unknown };
class HealthTimeout extends Error {}

async function bounded<T>(operation: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([operation, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new HealthTimeout()), CHECK_TIMEOUT_MS); })]);
  } finally { clearTimeout(timer); }
}

const serviceKeys = Object.keys(SERVICE_LABELS) as HealthService[];
const isService = (key: string): key is HealthService => Object.hasOwn(SERVICE_LABELS, key);
const healthy = (code: HealthCode): Probe => ({ status: "healthy", code });
const unavailable = (code: HealthCode): Probe => ({ status: "unavailable", code });
const missing = (): Probe => ({ status: "not_configured", code: "NOT_CONFIGURED" });

function workerProbe(heartbeat: Heartbeat | null): Probe {
  if (!heartbeat) return unavailable("WORKER_MISSING");
  if (heartbeat.status !== "running") return unavailable("WORKER_STOPPED");
  if (Date.now() - heartbeat.lastSeenAt.getTime() > WORKER_HEARTBEAT_MAX_AGE) return unavailable("WORKER_STALE");
  const details = heartbeat.details as { ffmpegReady?: unknown; queueReady?: unknown } | null;
  if (details?.queueReady !== true && details?.ffmpegReady !== true) return { status: "degraded", code: "WORKER_NOT_READY" };
  if (details?.queueReady !== true) return { status: "degraded", code: "WORKER_QUEUE_NOT_READY" };
  if (details.ffmpegReady !== true) return { status: "degraded", code: "WORKER_FFMPEG_MISSING" };
  return healthy("WORKER_OK");
}

function httpFailure(status: number): Probe {
  if (!Number.isInteger(status) || status < 100 || status > 599) return unavailable("INVALID_RESPONSE");
  return { status: status === 429 ? "degraded" : "unavailable", code: `HTTP_${status}` };
}

async function checkRedis(): Promise<Probe> {
  const address = process.env.REDIS_URL?.trim();
  if (!address) return missing();
  let url: URL;
  try { url = new URL(address); } catch { return missing(); }
  if (!["redis:", "rediss:"].includes(url.protocol)) return missing();
  const client = new Redis(address, { lazyConnect: true, enableOfflineQueue: false, enableReadyCheck: false, connectTimeout: CHECK_TIMEOUT_MS, retryStrategy: () => null, maxRetriesPerRequest: 0 });
  client.on("error", () => { /* Never log connection errors containing the URL. */ });
  try {
    const reply = await bounded((async () => { await client.connect(); return client.ping(); })());
    return reply === "PONG" ? healthy("REDIS_OK") : unavailable("INVALID_RESPONSE");
  } finally { client.disconnect(); }
}

async function checkR2(): Promise<Probe> {
  const config = getR2Config();
  if (!config) return missing();
  const client = new S3Client({ region: "auto", endpoint: config.endpoint, credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey }, forcePathStyle: true, maxAttempts: 1 });
  try {
    await bounded(client.send(new HeadBucketCommand({ Bucket: config.bucket }), { abortSignal: AbortSignal.timeout(CHECK_TIMEOUT_MS) }));
    return healthy("R2_OK");
  } catch (error) {
    const status = (error as { $metadata?: { httpStatusCode?: unknown } })?.$metadata?.httpStatusCode;
    if (typeof status === "number") return httpFailure(status);
    throw error;
  } finally { client.destroy(); }
}

async function checkTwilio(): Promise<Probe> {
  const config = getWhatsAppConfig();
  if (!config) return missing();
  if (isWhatsAppSandbox()) return { status: "degraded", code: "TWILIO_SANDBOX" };
  const response = await fetch("https://messaging.twilio.com/v2/Channels/Senders?Channel=whatsapp&PageSize=100", {
    headers: { Authorization: `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString("base64")}` },
    signal: AbortSignal.timeout(CHECK_TIMEOUT_MS), redirect: "manual",
  });
  if (!response.ok) return httpFailure(response.status);
  const data = await response.json() as { senders?: { sender_id?: string; status?: string; webhook?: { callback_url?: string; callback_method?: string; status_callback_url?: string; status_callback_method?: string } }[] };
  if (!Array.isArray(data.senders)) return unavailable("INVALID_RESPONSE");
  const sender = data.senders.find((item) => item.sender_id === config.from);
  if (!sender) return unavailable("TWILIO_SENDER_MISSING");
  if (sender.status?.toUpperCase() !== "ONLINE") return unavailable("TWILIO_OFFLINE");
  const incoming = process.env.TWILIO_WEBHOOK_URL?.trim();
  const callback = config.statusCallbackUrl;
  const correctCallbacks = incoming?.startsWith("https://") && callback?.startsWith("https://") && sender.webhook?.callback_url === incoming && sender.webhook.callback_method?.toUpperCase() === "POST" && sender.webhook.status_callback_url === callback && sender.webhook.status_callback_method?.toUpperCase() === "POST";
  return correctCallbacks ? healthy("TWILIO_OK") : { status: "degraded", code: "TWILIO_CALLBACKS" };
}

async function checkModel(model: string): Promise<Probe> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return missing();
  const response = await fetch(`https://api.openai.com/v1/models/${encodeURIComponent(model)}`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(CHECK_TIMEOUT_MS), redirect: "manual" });
  if (!response.ok) return httpFailure(response.status);
  const data = await response.json() as { id?: unknown };
  return data.id === model ? healthy("MODEL_ACCESS_OK") : unavailable("INVALID_RESPONSE");
}

async function performProbe(service: HealthService, run: () => Promise<Probe>) {
  const started = Date.now();
  let result: Probe;
  try { result = await bounded(run()); }
  catch (error) {
    const timedOut = error instanceof HealthTimeout || (error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name));
    result = unavailable(timedOut ? "TIMEOUT" : "CHECK_FAILED");
  }
  return { service, ...result, latencyMs: Math.min(2_147_483_647, Date.now() - started), checkedAt: new Date() };
}

function view(service: HealthService, probe: Probe, checkedAt: Date | null, latencyMs: number | null): ServiceHealthView {
  return { service, label: SERVICE_LABELS[service], status: probe.status, message: healthMessage(probe.code), checkedAt: checkedAt?.toISOString() ?? null, latencyMs };
}

async function readQueue(): Promise<AdminHealthView["queue"]> {
  const [scheduledPending, scheduledFailed, assistantPending, assistantFailed, assistantUncertain, summaryPending, summaryFailed, audioPending, audioFailed] = await Promise.all([
    prisma.scheduledMessage.count({ where: { status: { in: ["queued", "processing"] } } }),
    prisma.scheduledMessage.count({ where: { status: "failed" } }),
    prisma.assistantJob.count({ where: { status: { in: ["pending", "sending"] } } }),
    prisma.assistantJob.count({ where: { status: "failed" } }),
    prisma.assistantJob.count({ where: { status: "uncertain" } }),
    prisma.clinicalSummary.count({ where: { status: { in: ["queued", "processing"] } } }),
    prisma.clinicalSummary.count({ where: { status: "failed" } }),
    prisma.clinicalAudioJob.count({ where: { status: { in: ["uploading", "queued", "processing"] } } }),
    prisma.clinicalAudioJob.count({ where: { status: "failed" } }),
  ]);
  return { available: true, scheduledPending, scheduledFailed, assistantPending, assistantFailed, assistantUncertain, clinicalPending: summaryPending + audioPending, clinicalFailed: summaryFailed + audioFailed };
}

export async function getAdminHealthView(): Promise<AdminHealthView> {
  const [checks, heartbeat, counts] = await Promise.allSettled([
    bounded(prisma.serviceCheck.findMany({ orderBy: { checkedAt: "desc" }, take: 200 })),
    bounded(prisma.serviceHeartbeat.findUnique({ where: { key: MESSAGE_WORKER_HEARTBEAT } })),
    bounded(readQueue()),
  ]);
  const rows: CheckRow[] = checks.status === "fulfilled" ? checks.value : [];
  const queue = counts.status === "fulfilled" ? counts.value : { available: false, scheduledPending: 0, scheduledFailed: 0, assistantPending: 0, assistantFailed: 0, assistantUncertain: 0 };
  const now = new Date();
  const services = serviceKeys.map((service) => {
    if (service === "web") return view(service, healthy("PROCESS_OK"), now, 0);
    if (service === "worker") return view(service, heartbeat.status === "fulfilled" ? workerProbe(heartbeat.value) : { status: "unknown", code: "CHECK_FAILED" }, heartbeat.status === "fulfilled" ? heartbeat.value?.lastSeenAt ?? null : null, null);
    if (service === "queues") {
      let code: HealthCode = "QUEUES_OK";
      let status: ServiceStatus = "healthy";
      if (!queue.available) { code = "QUEUES_UNAVAILABLE"; status = "unavailable"; }
      else if (queue.assistantUncertain > 0) { code = "QUEUES_UNCERTAIN"; status = "degraded"; }
      else if (queue.scheduledFailed + queue.assistantFailed + (queue.clinicalFailed ?? 0) > 0) { code = "QUEUES_FAILURES"; status = "degraded"; }
      return view(service, { code, status }, now, null);
    }
    const latest = rows.find((row) => row.service === service);
    if (!latest) return view(service, { status: "unknown", code: "NOT_CHECKED" }, null, null);
    if (Date.now() - latest.checkedAt.getTime() > CHECK_MAX_AGE_MS) return view(service, { status: "unknown", code: "CHECK_STALE" }, latest.checkedAt, latest.latencyMs);
    const safeCode = safeHealthCode(latest.code);
    const code = safeCode ?? "NOT_CHECKED";
    const status = safeCode && SERVICE_STATUSES.includes(latest.status as ServiceStatus) ? latest.status as ServiceStatus : "unknown";
    return view(service, { status, code }, latest.checkedAt, latest.latencyMs);
  });
  return {
    services, queue,
    history: rows.filter((row) => isService(row.service)).slice(0, 50).map((row) => ({ id: row.id, service: row.service, status: SERVICE_STATUSES.includes(row.status as ServiceStatus) ? row.status : "unknown", code: safeHealthCode(row.code), checkedAt: row.checkedAt.toISOString(), latencyMs: row.latencyMs })),
  };
}

export async function runServiceHealthChecks(): Promise<AdminHealthView> {
  const heartbeat = () => prisma.serviceHeartbeat.findUnique({ where: { key: MESSAGE_WORKER_HEARTBEAT } }).then(workerProbe);
  const probes: [HealthService, () => Promise<Probe>][] = [
    ["web", async () => healthy("PROCESS_OK")],
    ["postgres", async () => { await prisma.$queryRaw`SELECT 1`; return healthy("DATABASE_OK"); }],
    ["redis", checkRedis], ["worker", heartbeat], ["r2", checkR2], ["twilio", checkTwilio],
    ["openai_extraction", () => checkModel(process.env.OPENAI_EXTRACTION_MODEL?.trim() || "gpt-4.1-mini")],
    ["openai_transcription", () => checkModel(process.env.OPENAI_TRANSCRIPTION_MODEL?.trim() || "gpt-transcribe")],
    ["openai_clinical", () => checkModel(process.env.OPENAI_CLINICAL_SUMMARY_MODEL?.trim() || "gpt-4.1-mini")],
    ["email", async () => isEmailConfigured() ? { status: "configured", code: "EMAIL_CONFIGURED" } : missing()],
    ["google", async () => getGoogleOAuthConfig() ? { status: "configured", code: "GOOGLE_CONFIGURED" } : missing()],
  ];
  const completed = await Promise.all(probes.map(([service, run]) => performProbe(service, run)));
  try { await bounded(prisma.serviceCheck.createMany({ data: completed })); }
  catch {
    // A failed database cannot store its own failure. Return current safe results instead.
    const snapshot = await getAdminHealthView();
    const replacements = new Map(completed.map((row) => [row.service, view(row.service, row, row.checkedAt, row.latencyMs)]));
    return { ...snapshot, services: snapshot.services.map((item) => replacements.get(item.service as HealthService) ?? item) };
  }
  return getAdminHealthView();
}
