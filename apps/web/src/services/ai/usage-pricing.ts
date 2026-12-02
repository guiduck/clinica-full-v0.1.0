import type { UsageMetrics } from "./usage-metrics";

const VERIFIED_AT = "2026-12-02";
const TOKEN_SOURCE = "https://developers.openai.com/api/docs/pricing";
const AUDIO_SOURCE = "https://developers.openai.com/api/docs/models/gpt-transcribe";

export function estimateUsageCost(model: string, metrics?: UsageMetrics) {
  const common = { verifiedAt: VERIFIED_AT, currency: "USD", model };
  if (model === "gpt-4.1-mini") {
    const rates = { inputUsdPerMillionTokens: 0.40, cachedInputUsdPerMillionTokens: 0.10, outputUsdPerMillionTokens: 1.60 };
    const complete = metrics && metrics.inputTokens !== null && metrics.cachedInputTokens !== null && metrics.outputTokens !== null;
    const snapshot = { ...common, ...rates, sourceUrl: TOKEN_SOURCE, basis: "unknown" };
    if (!complete) return { estimatedCostUsd: null, pricingSnapshot: { ...snapshot, reason: "missing_token_usage" } };
    const cost = ((metrics.inputTokens! - metrics.cachedInputTokens!) * rates.inputUsdPerMillionTokens + metrics.cachedInputTokens! * rates.cachedInputUsdPerMillionTokens + metrics.outputTokens! * rates.outputUsdPerMillionTokens) / 1_000_000;
    return { estimatedCostUsd: cost.toFixed(9), pricingSnapshot: { ...snapshot, basis: "provider_usage" } };
  }
  if (model === "gpt-transcribe") {
    const snapshot = { ...common, sourceUrl: AUDIO_SOURCE, audioUsdPerMinute: 0.0045, basis: "unknown" };
    if (metrics?.audioSeconds === null || metrics?.audioSeconds === undefined || !metrics.audioBasis) return { estimatedCostUsd: null, pricingSnapshot: { ...snapshot, reason: "missing_audio_duration" } };
    return { estimatedCostUsd: (metrics.audioSeconds / 60 * snapshot.audioUsdPerMinute).toFixed(9), pricingSnapshot: { ...snapshot, basis: metrics.audioBasis } };
  }
  return { estimatedCostUsd: null, pricingSnapshot: { ...common, sourceUrl: null, basis: "unknown", reason: "unrecognized_model" } };
}
