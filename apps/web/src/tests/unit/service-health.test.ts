import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getAdminHealthView, runServiceHealthChecks } from "@/services/admin/service-health";

const deps = vi.hoisted(() => ({
  findChecks: vi.fn(), saveChecks: vi.fn(), heartbeat: vi.fn(), query: vi.fn(), scheduledCount: vi.fn(), assistantCount: vi.fn(), summaryCount: vi.fn(), audioCount: vi.fn(),
  redisConstructor: vi.fn(), connect: vi.fn(), ping: vi.fn(), disconnect: vi.fn(),
  s3Constructor: vi.fn(), head: vi.fn(), destroy: vi.fn(), r2Config: vi.fn(), twilioConfig: vi.fn(), sandbox: vi.fn(), email: vi.fn(), google: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: {
  serviceCheck: { findMany: deps.findChecks, createMany: deps.saveChecks },
  serviceHeartbeat: { findUnique: deps.heartbeat }, $queryRaw: deps.query,
  scheduledMessage: { count: deps.scheduledCount }, assistantJob: { count: deps.assistantCount },
  clinicalSummary: { count: deps.summaryCount }, clinicalAudioJob: { count: deps.audioCount },
} }));
vi.mock("ioredis", () => ({ default: class {
  constructor(...args: unknown[]) { deps.redisConstructor(...args); }
  connect = deps.connect; ping = deps.ping; disconnect = deps.disconnect;
  on() { return this; }
} }));
vi.mock("@aws-sdk/client-s3", () => ({
  S3Client: class { constructor(...args: unknown[]) { deps.s3Constructor(...args); } send = deps.head; destroy = deps.destroy; },
  HeadBucketCommand: class { constructor(public input: unknown) {} },
}));
vi.mock("@/services/storage/r2-config", () => ({ getR2Config: deps.r2Config }));
vi.mock("@/services/notifications/whatsapp-config", () => ({ getWhatsAppConfig: deps.twilioConfig, isWhatsAppSandbox: deps.sandbox }));
vi.mock("@/services/email/email-config", () => ({ isEmailConfigured: deps.email }));
vi.mock("@/services/auth/google-oauth", () => ({ getGoogleOAuthConfig: deps.google }));

type Row = { id: string; service: string; status: string; code: string | null; latencyMs: number; checkedAt: Date };
let rows: Row[];
const service = (result: Awaited<ReturnType<typeof getAdminHealthView>>, name: string) => result.services.find((item) => item.service === name)!;

describe("admin health checks", () => {
  beforeEach(() => {
    vi.clearAllMocks(); rows = [];
    vi.stubEnv("REDIS_URL", "redis://:private-redis-password@redis:6379");
    vi.stubEnv("OPENAI_API_KEY", "");
    deps.findChecks.mockImplementation(async () => rows);
    deps.saveChecks.mockImplementation(async ({ data }: { data: Omit<Row, "id">[] }) => { rows = data.map((row, index) => ({ id: `check-${index}`, ...row })); return { count: data.length }; });
    deps.heartbeat.mockImplementation(async () => ({ status: "running", lastSeenAt: new Date(), details: { queueReady: true, ffmpegReady: true } }));
    deps.query.mockResolvedValue([{ one: 1 }]);
    deps.connect.mockResolvedValue(undefined); deps.ping.mockResolvedValue("PONG");
    deps.scheduledCount.mockResolvedValue(0); deps.assistantCount.mockResolvedValue(0); deps.summaryCount.mockResolvedValue(0); deps.audioCount.mockResolvedValue(0);
    deps.head.mockResolvedValue({}); deps.r2Config.mockReturnValue(null); deps.twilioConfig.mockReturnValue(null); deps.sandbox.mockReturnValue(false); deps.email.mockReturnValue(false); deps.google.mockReturnValue(null);
    vi.stubGlobal("fetch", vi.fn());
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("reads cached checks, heartbeat and real queue states without probing providers", async () => {
    rows = [{ id: "check", service: "postgres", status: "healthy", code: "DATABASE_OK", latencyMs: 2, checkedAt: new Date() }];
    deps.scheduledCount.mockResolvedValueOnce(4).mockResolvedValueOnce(1);
    deps.assistantCount.mockResolvedValueOnce(2).mockResolvedValueOnce(3).mockResolvedValueOnce(1);
    deps.summaryCount.mockResolvedValueOnce(6).mockResolvedValueOnce(2);
    deps.audioCount.mockResolvedValueOnce(3).mockResolvedValueOnce(1);
    const result = await getAdminHealthView();
    expect(service(result, "postgres").status).toBe("healthy");
    expect(result.queue).toEqual({ available: true, scheduledPending: 4, scheduledFailed: 1, assistantPending: 2, assistantFailed: 3, assistantUncertain: 1, clinicalPending: 9, clinicalFailed: 3 });
    expect(deps.scheduledCount).toHaveBeenCalledWith({ where: { status: { in: ["queued", "processing"] } } });
    expect(deps.assistantCount).toHaveBeenCalledWith({ where: { status: { in: ["pending", "sending"] } } });
    expect(deps.summaryCount).toHaveBeenCalledWith({ where: { status: { in: ["queued", "processing"] } } });
    expect(deps.audioCount).toHaveBeenCalledWith({ where: { status: { in: ["uploading", "queued", "processing"] } } });
    expect(service(result, "queues").status).toBe("degraded");
    expect(fetch).not.toHaveBeenCalled(); expect(deps.redisConstructor).not.toHaveBeenCalled(); expect(deps.head).not.toHaveBeenCalled();
  });

  it("never reports a missing or stale worker as healthy", async () => {
    deps.heartbeat.mockResolvedValueOnce(null);
    expect(service(await getAdminHealthView(), "worker").status).toBe("unavailable");
    deps.heartbeat.mockResolvedValueOnce({ status: "running", lastSeenAt: new Date(Date.now() - 60_001), details: { ffmpegReady: true, queueReady: true } });
    expect(service(await getAdminHealthView(), "worker").message).toContain("60 segundos");
    deps.heartbeat.mockResolvedValueOnce({ status: "running", lastSeenAt: new Date(), details: { ffmpegReady: false, queueReady: true } });
    expect(service(await getAdminHealthView(), "worker")).toMatchObject({ status: "degraded", message: expect.stringContaining("FFmpeg") });
  });

  it("closes the dedicated Redis connection and labels configuration-only services honestly", async () => {
    deps.email.mockReturnValue(true); deps.google.mockReturnValue({ clientId: "private-client-id", clientSecret: "private-secret" });
    const result = await runServiceHealthChecks();
    expect(deps.ping).toHaveBeenCalledOnce(); expect(deps.disconnect).toHaveBeenCalledOnce();
    expect(service(result, "redis").status).toBe("healthy");
    expect(service(result, "email")).toMatchObject({ status: "configured", message: expect.stringContaining("não foi testada") });
    expect(service(result, "google").status).toBe("configured");
    expect(deps.redisConstructor).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ lazyConnect: true, enableOfflineQueue: false, maxRetriesPerRequest: 0 }));
    expect(JSON.stringify(rows)).not.toContain("private-");
  });

  it("bounds a stalled Redis probe and still closes its connection", async () => {
    vi.useFakeTimers();
    deps.connect.mockImplementation(() => new Promise(() => {}));
    const running = runServiceHealthChecks();
    await vi.advanceTimersByTimeAsync(5001);
    const result = await running;
    expect(service(result, "redis").status).toBe("unavailable");
    expect(deps.disconnect).toHaveBeenCalledOnce();
    expect(rows.find((row) => row.service === "redis")?.code).toBe("TIMEOUT");
  });

  it("does not expose provider bodies or credentials on HTTP 403", async () => {
    deps.twilioConfig.mockReturnValue({ accountSid: "private-sid", authToken: "private-token", from: "whatsapp:+15673812105", statusCallbackUrl: "https://example.invalid/api/webhooks/twilio/whatsapp" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: "private-provider-payload" }), { status: 403 })));
    const result = await runServiceHealthChecks();
    expect(service(result, "twilio")).toMatchObject({ status: "unavailable", message: expect.stringContaining("403") });
    expect(JSON.stringify(result)).not.toContain("private-"); expect(JSON.stringify(rows)).not.toContain("private-");
  });

  it("distinguishes an ONLINE sender with missing callbacks from a working configuration", async () => {
    deps.twilioConfig.mockReturnValue({ accountSid: "ACtest", authToken: "private-token", from: "whatsapp:+15673812105", statusCallbackUrl: "https://example.invalid/api/webhooks/twilio/whatsapp" });
    vi.stubEnv("TWILIO_WEBHOOK_URL", "https://example.invalid/api/webhooks/twilio/whatsapp");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ senders: [{ sender_id: "whatsapp:+15673812105", status: "ONLINE", webhook: { callback_url: "", callback_method: null } }] })));
    expect(service(await runServiceHealthChecks(), "twilio").status).toBe("degraded");
    expect(rows.find((row) => row.service === "twilio")?.code).toBe("TWILIO_CALLBACKS");
  });

  it("uses only model GET requests and a read-only bucket command", async () => {
    vi.stubEnv("OPENAI_API_KEY", "private-openai-key");
    deps.r2Config.mockReturnValue({ endpoint: "https://example.r2.cloudflarestorage.com", bucket: "test-bucket", accessKeyId: "private-access", secretAccessKey: "private-secret" });
    const fetcher = vi.fn(async (url: string) => Response.json({ id: decodeURIComponent(url.split("/").pop()!) }));
    vi.stubGlobal("fetch", fetcher);
    const result = await runServiceHealthChecks();
    expect(service(result, "openai_transcription").status).toBe("healthy");
    expect(service(result, "openai_extraction").message).toContain("não executa inferência");
    expect(service(result, "openai_clinical").status).toBe("healthy");
    expect(fetcher).toHaveBeenCalledTimes(3);
    for (const [url, options] of (fetcher.mock.calls as unknown as [string, RequestInit][])) {
      expect(url).toMatch(/^https:\/\/api\.openai\.com\/v1\/models\//);
      expect(options.method).toBeUndefined(); expect(options.body).toBeUndefined(); expect(options.signal).toBeInstanceOf(AbortSignal);
    }
    expect(deps.head).toHaveBeenCalledWith(expect.objectContaining({ input: { Bucket: "test-bucket" } }), expect.objectContaining({ abortSignal: expect.any(AbortSignal) }));
    expect(deps.destroy).toHaveBeenCalledOnce();
    expect(JSON.stringify(rows)).not.toContain("private-");
  });

  it("marks queue totals unavailable when the database cannot be read", async () => {
    deps.findChecks.mockRejectedValue(new Error("private database URL"));
    deps.heartbeat.mockRejectedValue(new Error("private database URL"));
    deps.scheduledCount.mockRejectedValue(new Error("private database URL"));
    const result = await getAdminHealthView();
    expect(result.queue.available).toBe(false);
    expect(service(result, "queues").status).toBe("unavailable");
    expect(service(result, "web").status).toBe("healthy");
    expect(service(result, "postgres").status).toBe("unknown");
    expect(service(result, "worker").status).toBe("unknown");
    expect(JSON.stringify(result)).not.toContain("private");
  });

  it("closes the bucket client on access denial and stores only the HTTP code", async () => {
    deps.r2Config.mockReturnValue({ endpoint: "https://example.r2.cloudflarestorage.com", bucket: "test-bucket", accessKeyId: "private-access", secretAccessKey: "private-secret" });
    deps.head.mockRejectedValue(Object.assign(new Error("private-secret"), { $metadata: { httpStatusCode: 403 } }));
    const result = await runServiceHealthChecks();
    expect(service(result, "r2").status).toBe("unavailable");
    expect(deps.destroy).toHaveBeenCalledOnce();
    expect(rows.find((row) => row.service === "r2")?.code).toBe("HTTP_403");
    expect(JSON.stringify(result)).not.toContain("private-");
  });

  it("returns the safe current database failure even when that failure cannot be persisted", async () => {
    deps.query.mockRejectedValue(new Error("private database address"));
    deps.saveChecks.mockRejectedValue(new Error("private database address"));
    deps.findChecks.mockRejectedValue(new Error("private database address"));
    deps.scheduledCount.mockRejectedValue(new Error("private database address"));
    const result = await runServiceHealthChecks();
    expect(service(result, "postgres")).toMatchObject({ status: "unavailable" });
    expect(service(result, "web").status).toBe("healthy");
    expect(result.queue.available).toBe(false);
    expect(JSON.stringify(result)).not.toContain("private");
  });

  it("does not display stale health or unknown database codes as confirmed health", async () => {
    rows = [
      { id: "stale", service: "postgres", status: "healthy", code: "DATABASE_OK", latencyMs: 1, checkedAt: new Date(Date.now() - 300_001) },
      { id: "unknown", service: "redis", status: "healthy", code: "private-connection-error", latencyMs: 1, checkedAt: new Date() },
    ];
    const result = await getAdminHealthView();
    expect(service(result, "postgres").status).toBe("unknown");
    expect(service(result, "redis").status).toBe("unknown");
    expect(JSON.stringify(result)).not.toContain("private-");
  });
});
