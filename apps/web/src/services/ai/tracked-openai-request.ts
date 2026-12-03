import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/errors/domain-errors";
import { readUsageMetrics } from "./usage-metrics";
import { estimateUsageCost } from "./usage-pricing";

export type AiUsageContext = { userId: string; sourceRef: string };
type TrackedRequest = {
  source?: "whatsapp_assistant" | "clinical_summary" | "clinical_audio";
  model: string;
  operation: "extract_paciente" | "extract_receita" | "extract_despesa" | "transcription" | "session_summary" | "patient_followup_summary";
  context?: AiUsageContext;
  wavSeconds?: number | null;
  audioSecondsEstimate?: number | null;
  request: () => Promise<Response>;
};

const SAFE_PROVIDER_CODES = new Set(["invalid_api_key", "insufficient_quota", "rate_limit_exceeded", "model_not_found", "invalid_request_error", "server_error", "context_length_exceeded", "content_policy_violation", "unsupported_country_region_territory", "billing_hard_limit_reached", "permission_denied", "account_deactivated", "invalid_value", "invalid_parameter"]);

function providerErrorCode(payload: unknown, httpStatus: number) {
  if (payload && typeof payload === "object" && "error" in payload) {
    const error = payload.error;
    if (error && typeof error === "object" && "code" in error && typeof error.code === "string" && SAFE_PROVIDER_CODES.has(error.code)) return error.code;
  }
  return `HTTP_${httpStatus}`;
}

function requestId(response: Response) {
  const value = response.headers?.get("x-request-id");
  return value && /^req_[a-zA-Z0-9_-]{1,128}$/.test(value) ? value : null;
}

function latency(started: number) {
  return Math.min(2_147_483_647, Math.max(0, Math.round(Date.now() - started)));
}

export async function trackedOpenAiRequest(input: TrackedRequest): Promise<{ response: Response; payload: unknown }> {
  let event: { id: string };
  // Always use global Prisma, never the assistant job's interactive transaction.
  // If this durable insert fails, no provider request is allowed to start.
  try {
    event = await prisma.aiUsageEvent.create({ data: {
      userId: input.context?.userId ?? null,
      sourceRef: input.context?.sourceRef ?? null,
      source: input.source ?? "whatsapp_assistant", operation: input.operation, provider: "openai",
      model: input.model, status: "started", pricingSnapshot: estimateUsageCost(input.model).pricingSnapshot,
    }, select: { id: true } });
  } catch {
    throw new DomainError("CONFIGURATION", "Não consegui iniciar a operação com IA agora. Tente novamente ou use o aplicativo. Nenhum dado foi salvo.");
  }
  const started = Date.now();
  async function complete(data: Parameters<typeof prisma.aiUsageEvent.update>[0]["data"]) {
    try { await prisma.aiUsageEvent.update({ where: { id: event.id }, data }); }
    catch { console.error("[ai-usage]", { eventId: event.id, code: "FINALIZATION_FAILED" }); }
  }

  let response: Response;
  try { response = await input.request(); }
  catch (error) {
    const name = error && typeof error === "object" && "name" in error ? error.name : null;
    const timeout = name === "TimeoutError" || name === "AbortError";
    await complete({ status: "failed", completedAt: new Date(), durationMs: latency(started), errorCode: timeout ? "REQUEST_TIMEOUT" : "NETWORK_FAILURE", estimatedCostUsd: null });
    throw error;
  }
  let payload: unknown = null;
  try { payload = await response.json(); }
  catch {
    await complete({ status: "failed", completedAt: new Date(), durationMs: latency(started), httpStatus: response.status, providerRequestId: requestId(response), errorCode: response.ok ? "INVALID_JSON" : `HTTP_${response.status}`, estimatedCostUsd: null });
    if (!response.ok) return { response, payload: null };
    throw new DomainError("PROVIDER_FAILURE", "A IA retornou uma resposta inválida. Tente novamente ou use o aplicativo. Nenhum dado foi salvo.");
  }
  if (!response.ok) {
    const metrics = readUsageMetrics(payload);
    await complete({ status: "failed", completedAt: new Date(), durationMs: latency(started), httpStatus: response.status, providerRequestId: requestId(response), errorCode: providerErrorCode(payload, response.status), estimatedCostUsd: null,
      inputTokens: metrics.inputTokens, cachedInputTokens: metrics.cachedInputTokens, outputTokens: metrics.outputTokens, audioSeconds: metrics.audioSeconds });
    return { response, payload };
  }
  const metrics = readUsageMetrics(payload, input.wavSeconds ?? input.audioSecondsEstimate, input.audioSecondsEstimate !== undefined ? "audio_estimate" : "wav_estimate");
  const estimate = estimateUsageCost(input.model, metrics);
  await complete({ status: "succeeded", completedAt: new Date(), durationMs: latency(started), httpStatus: response.status, providerRequestId: requestId(response), errorCode: null,
    inputTokens: metrics.inputTokens, cachedInputTokens: metrics.cachedInputTokens, outputTokens: metrics.outputTokens, audioSeconds: metrics.audioSeconds,
    estimatedCostUsd: estimate.estimatedCostUsd, pricingSnapshot: estimate.pricingSnapshot });
  return { response, payload };
}
