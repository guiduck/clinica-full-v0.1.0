export type ServiceStatus = "healthy" | "degraded" | "unavailable" | "configured" | "not_configured" | "unknown";

export type ServiceHealthView = {
  service: string;
  label: string;
  status: ServiceStatus;
  message: string;
  checkedAt: string | null;
  latencyMs: number | null;
};

export type AdminHealthView = {
  services: ServiceHealthView[];
  history: { id: string; service: string; status: string; code: string | null; checkedAt: string; latencyMs: number | null }[];
  queue: { available: boolean; scheduledPending: number; scheduledFailed: number; assistantPending: number; assistantFailed: number; assistantUncertain: number; clinicalPending?: number; clinicalFailed?: number };
};

export type AiUsageRow = {
  id: string; userId: string | null; source: string; operation: string; model: string; status: string;
  inputTokens: number | null; outputTokens: number | null; cachedInputTokens: number | null;
  audioSeconds: number | null; estimatedCostUsd: string | null; startedAt: string;
  durationMs: number | null; errorCode: string | null;
  costBasis?: "provider_usage" | "wav_estimate" | "audio_estimate" | "unknown";
};

export type AdminAiUsageView = {
  available: boolean;
  days: number; totalRequests: number; failedRequests: number; unknownCostRequests: number;
  estimatedCostUsd: string; inputTokens: number; outputTokens: number; audioSeconds: number;
  bySource: { source: string; operation: string; model: string; requests: number; estimatedCostUsd: string; unknownCosts: number }[];
  events: AiUsageRow[];
  nextCursor: string | null;
};

export type AdminDashboardView = {
  health: AdminHealthView;
  ai: AdminAiUsageView;
  notices: { key: string; title: string; message: string }[];
};
