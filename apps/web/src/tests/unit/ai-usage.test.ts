import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readUsageMetrics, estimatePcmWavSeconds } from "@/services/ai/usage-metrics";
import { estimateUsageCost } from "@/services/ai/usage-pricing";
import { trackedOpenAiRequest } from "@/services/ai/tracked-openai-request";
import { extractAssistantFields, transcribeAssistantAudio } from "@/services/assistant/assistant-ai";

const database = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { aiUsageEvent: database } }));

const tokens = { input_tokens: 1000, input_tokens_details: { cached_tokens: 200 }, output_tokens: 100 };
const context = { userId: "owner", sourceRef: "assistant-job" };

function wav(seconds: number, streaming = false) {
  const rate = 32_000;
  const bytes = Buffer.alloc(44 + rate * seconds);
  bytes.write("RIFF", 0); bytes.writeUInt32LE(streaming ? 0xffffffff : bytes.length - 8, 4); bytes.write("WAVE", 8);
  bytes.write("fmt ", 12); bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(16_000, 24); bytes.writeUInt32LE(rate, 28); bytes.writeUInt16LE(2, 32); bytes.writeUInt16LE(16, 34);
  bytes.write("data", 36); bytes.writeUInt32LE(streaming ? 0xffffffff : bytes.length - 44, 40);
  return bytes;
}

describe("AI usage accounting", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    database.create.mockResolvedValue({ id: "usage-event" });
    database.update.mockResolvedValue({ id: "usage-event" });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it("durably starts before the provider call and records measured cached-token cost", async () => {
    const request = vi.fn().mockResolvedValue(Response.json({ usage: tokens }, { headers: { "x-request-id": "req_provider123" } }));
    await trackedOpenAiRequest({ model: "gpt-4.1-mini", operation: "extract_receita", context, request });
    expect(database.create.mock.invocationCallOrder[0]).toBeLessThan(request.mock.invocationCallOrder[0]);
    expect(database.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ userId: "owner", sourceRef: "assistant-job", source: "whatsapp_assistant", status: "started" }) }));
    expect(database.update).toHaveBeenCalledWith({ where: { id: "usage-event" }, data: expect.objectContaining({ status: "succeeded", inputTokens: 1000, cachedInputTokens: 200, outputTokens: 100, estimatedCostUsd: "0.000500000", providerRequestId: "req_provider123", httpStatus: 200, durationMs: expect.any(Number), pricingSnapshot: expect.objectContaining({ verifiedAt: "2026-12-02", basis: "provider_usage", inputUsdPerMillionTokens: 0.4 }) }) });
  });

  it("does not call the provider when the initial durable insert fails", async () => {
    database.create.mockRejectedValue(new Error("private database details"));
    const request = vi.fn();
    await expect(trackedOpenAiRequest({ model: "gpt-4.1-mini", operation: "extract_paciente", request })).rejects.toMatchObject({ code: "CONFIGURATION" });
    expect(request).not.toHaveBeenCalled();
    expect(database.update).not.toHaveBeenCalled();
  });

  it("preserves the started event and returns the response when finalization fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    database.update.mockRejectedValue(new Error("private patient data"));
    const request = vi.fn().mockResolvedValue(Response.json({ usage: tokens }));
    await expect(trackedOpenAiRequest({ model: "gpt-4.1-mini", operation: "extract_paciente", request })).resolves.toMatchObject({ payload: { usage: tokens } });
    expect(request).toHaveBeenCalledOnce();
    expect(log).toHaveBeenCalledWith("[ai-usage]", { eventId: "usage-event", code: "FINALIZATION_FAILED" });
    expect(JSON.stringify(log.mock.calls)).not.toContain("private patient data");
  });

  it("keeps failed HTTP cost unknown and excludes raw error bodies and untrusted IDs", async () => {
    const request = vi.fn().mockResolvedValue(Response.json({ error: { code: "private_phone_and_prompt", message: "PRIVATE_AUDIO_AND_CREDENTIALS" } }, { status: 429, headers: { "x-request-id": "private@example.com" } }));
    const result = await trackedOpenAiRequest({ model: "gpt-transcribe", operation: "transcription", wavSeconds: 5, context, request });
    expect(result.response.status).toBe(429);
    const data = database.update.mock.calls[0][0].data;
    expect(data).toMatchObject({ status: "failed", estimatedCostUsd: null, errorCode: "HTTP_429", providerRequestId: null, audioSeconds: null });
    expect(JSON.stringify(database.create.mock.calls) + JSON.stringify(database.update.mock.calls)).not.toMatch(/PRIVATE|private_phone|private@example/);
  });

  it("stores only allowlisted provider failure codes", async () => {
    await trackedOpenAiRequest({ model: "gpt-4.1-mini", operation: "extract_despesa", request: async () => Response.json({ error: { code: "insufficient_quota", message: "private billing data" } }, { status: 429 }) });
    expect(database.update.mock.calls[0][0].data).toMatchObject({ status: "failed", errorCode: "insufficient_quota", estimatedCostUsd: null });
  });

  it("tracks network timeouts without raw exception messages", async () => {
    const error = new DOMException("PRIVATE_URL", "TimeoutError");
    await expect(trackedOpenAiRequest({ model: "gpt-transcribe", operation: "transcription", request: async () => { throw error; } })).rejects.toBe(error);
    expect(database.update.mock.calls[0][0].data).toMatchObject({ status: "failed", errorCode: "REQUEST_TIMEOUT", estimatedCostUsd: null });
    expect(JSON.stringify(database.update.mock.calls)).not.toContain("PRIVATE_URL");
  });

  it("never assumes missing usage or unknown models cost zero", async () => {
    await trackedOpenAiRequest({ model: "gpt-4.1-mini", operation: "extract_paciente", request: async () => Response.json({ output: [] }) });
    expect(database.update.mock.calls[0][0].data).toMatchObject({ status: "succeeded", inputTokens: null, cachedInputTokens: null, outputTokens: null, estimatedCostUsd: null });
    expect(estimateUsageCost("unknown-model", readUsageMetrics({ usage: tokens }))).toMatchObject({ estimatedCostUsd: null, pricingSnapshot: { reason: "unrecognized_model" } });
    expect(estimateUsageCost("gpt-4.1-mini", readUsageMetrics({ usage: { input_tokens: 20, output_tokens: 5 } })).estimatedCostUsd).toBeNull();
  });

  it("uses measured provider audio seconds ahead of the labeled WAV estimate", async () => {
    await trackedOpenAiRequest({ model: "gpt-transcribe", operation: "transcription", wavSeconds: 120, request: async () => Response.json({ usage: { type: "duration", seconds: 60 }, text: "PRIVATE_TRANSCRIPT" }) });
    const data = database.update.mock.calls[0][0].data;
    expect(data).toMatchObject({ audioSeconds: 60, estimatedCostUsd: "0.004500000", pricingSnapshot: { basis: "provider_usage", audioUsdPerMinute: 0.0045 } });
    expect(JSON.stringify(data)).not.toContain("PRIVATE_TRANSCRIPT");
  });

  it("estimates valid PCM and streaming WAVs but rejects truncated or inconsistent headers", () => {
    expect(estimatePcmWavSeconds(wav(2))).toBe(2);
    expect(estimatePcmWavSeconds(wav(3, true))).toBe(3);
    const invalidRate = wav(2); invalidRate.writeUInt32LE(1, 28);
    expect(estimatePcmWavSeconds(invalidRate)).toBeNull();
    expect(estimatePcmWavSeconds(wav(2).subarray(0, 50))).toBeNull();
    expect(estimatePcmWavSeconds(new Uint8Array([1, 2, 3]))).toBeNull();
  });

  it("tracks a real adapter invocation without storing prompts, keys, or extracted data", async () => {
    vi.stubEnv("OPENAI_API_KEY", "PRIVATE_API_KEY");
    const fields: Record<string, string | null> = Object.fromEntries(["name", "phone", "email", "cpf", "birthDate", "description", "value", "date", "dueDate", "category", "status"].map((field) => [field, null]));
    fields.name = "PRIVATE_PATIENT";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ usage: tokens, output: [{ content: [{ type: "output_text", text: JSON.stringify(fields) }] }] })));
    const result = await extractAssistantFields("paciente", "PRIVATE_PROMPT", {}, context);
    expect(result.name).toBe("PRIVATE_PATIENT");
    expect(JSON.stringify(database.create.mock.calls) + JSON.stringify(database.update.mock.calls)).not.toMatch(/PRIVATE_API_KEY|PRIVATE_PATIENT|PRIVATE_PROMPT/);
  });

  it("labels WAV-based audio cost explicitly and returns the transcript without double-reading JSON", async () => {
    vi.stubEnv("OPENAI_API_KEY", "PRIVATE_API_KEY");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ text: "Texto de validação" })));
    await expect(transcribeAssistantAudio(wav(2), context)).resolves.toBe("Texto de validação");
    expect(database.update.mock.calls[0][0].data).toMatchObject({ audioSeconds: 2, estimatedCostUsd: "0.000150000", pricingSnapshot: { basis: "wav_estimate" } });
  });

  it("retains a failed unknown-cost attempt for invalid JSON without exposing its body", async () => {
    await expect(trackedOpenAiRequest({ model: "gpt-4.1-mini", operation: "extract_paciente", request: async () => new Response("PRIVATE_INVALID_BODY") })).rejects.toMatchObject({ code: "PROVIDER_FAILURE" });
    expect(database.update.mock.calls[0][0].data).toMatchObject({ status: "failed", errorCode: "INVALID_JSON", estimatedCostUsd: null });
    expect(JSON.stringify(database.update.mock.calls)).not.toContain("PRIVATE_INVALID_BODY");
  });
});
