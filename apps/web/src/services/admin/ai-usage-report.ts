import { prisma } from "@/lib/prisma";
import type { AdminAiUsageView } from "@/types/admin";

export function usageDays(value?: string) {
  if (value === "7") return 7;
  if (value === "90") return 90;
  return 30;
}

export async function getAdminAiUsage(days: number, cursor?: string): Promise<AdminAiUsageView> {
  try { return await readAdminAiUsage(days, cursor); }
  catch {
    return { available: false, days: [7, 30, 90].includes(days) ? days : 30, totalRequests: 0, failedRequests: 0, unknownCostRequests: 0, estimatedCostUsd: "0", inputTokens: 0, outputTokens: 0, audioSeconds: 0, bySource: [], events: [], nextCursor: null };
  }
}

async function readAdminAiUsage(days: number, cursor?: string): Promise<AdminAiUsageView> {
  const allowedDays = [7, 30, 90].includes(days) ? days : 30;
  const where = { startedAt: { gte: new Date(Date.now() - allowedDays * 86400_000) } };
  const safeCursor = cursor && /^[a-zA-Z0-9_-]{1,128}$/.test(cursor) ? cursor : undefined;
  const [totals, failedRequests, knownCosts, grouped, rows] = await Promise.all([
    prisma.aiUsageEvent.aggregate({ where, _count: { _all: true }, _sum: { estimatedCostUsd: true, inputTokens: true, outputTokens: true, audioSeconds: true } }),
    prisma.aiUsageEvent.count({ where: { ...where, status: "failed" } }),
    prisma.aiUsageEvent.count({ where: { ...where, estimatedCostUsd: { not: null } } }),
    prisma.aiUsageEvent.groupBy({ by: ["source", "operation", "model"], where, _count: { _all: true, estimatedCostUsd: true }, _sum: { estimatedCostUsd: true } }),
    prisma.aiUsageEvent.findMany({ where, orderBy: [{ startedAt: "desc" }, { id: "desc" }], take: 51, ...(safeCursor ? { cursor: { id: safeCursor }, skip: 1 } : {}),
      select: { id: true, userId: true, source: true, operation: true, model: true, status: true, inputTokens: true, cachedInputTokens: true, outputTokens: true, audioSeconds: true, estimatedCostUsd: true, startedAt: true, durationMs: true, errorCode: true, pricingSnapshot: true } }),
  ]);
  const page = rows.slice(0, 50);
  return {
    available: true, days: allowedDays, totalRequests: totals._count._all, failedRequests,
    unknownCostRequests: totals._count._all - knownCosts,
    estimatedCostUsd: totals._sum.estimatedCostUsd?.toString() ?? "0",
    inputTokens: totals._sum.inputTokens ?? 0, outputTokens: totals._sum.outputTokens ?? 0, audioSeconds: totals._sum.audioSeconds ?? 0,
    bySource: grouped.map((group) => ({ source: group.source, operation: group.operation, model: group.model, requests: group._count._all,
      estimatedCostUsd: group._sum.estimatedCostUsd?.toString() ?? "0", unknownCosts: group._count._all - group._count.estimatedCostUsd })),
    events: page.map(({ pricingSnapshot, ...row }) => {
      const basis = pricingSnapshot && typeof pricingSnapshot === "object" && !Array.isArray(pricingSnapshot) ? pricingSnapshot.basis : null;
      const costBasis = basis === "provider_usage" || basis === "wav_estimate" || basis === "audio_estimate" ? basis : "unknown";
      return { ...row, costBasis, estimatedCostUsd: row.estimatedCostUsd?.toString() ?? null, startedAt: row.startedAt.toISOString() };
    }),
    nextCursor: rows.length > 50 ? page.at(-1)!.id : null,
  };
}
