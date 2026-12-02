import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAdminAiUsage, usageDays } from "@/services/admin/ai-usage-report";

const events = vi.hoisted(() => ({ aggregate: vi.fn(), count: vi.fn(), groupBy: vi.fn(), findMany: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { aiUsageEvent: events } }));

describe("admin AI usage report", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    events.aggregate.mockResolvedValue({ _count: { _all: 2 }, _sum: { estimatedCostUsd: { toString: () => "0.001" }, inputTokens: 100, outputTokens: 20, audioSeconds: null } });
    events.count.mockImplementation(({ where }) => Promise.resolve(where.status === "failed" ? 1 : 1));
    events.groupBy.mockResolvedValue([{ source: "whatsapp_assistant", operation: "extract_paciente", model: "gpt-4.1-mini", _count: { _all: 2, estimatedCostUsd: 1 }, _sum: { estimatedCostUsd: { toString: () => "0.001" } } }]);
    events.findMany.mockResolvedValue([{ id: "event", userId: "owner", source: "whatsapp_assistant", operation: "transcription", model: "gpt-transcribe", status: "succeeded", inputTokens: null, cachedInputTokens: null, outputTokens: null, audioSeconds: 10, estimatedCostUsd: null, startedAt: new Date("2026-12-02"), durationMs: 100, errorCode: null, pricingSnapshot: { basis: "wav_estimate", unexpectedPrivateField: "not-exposed" } }]);
  });
  it("aggregates the whole period and preserves unknown costs instead of inventing zero", async () => {
    const report = await getAdminAiUsage(30);
    expect(report).toMatchObject({ available: true, totalRequests: 2, unknownCostRequests: 1, estimatedCostUsd: "0.001" });
    expect(report.bySource[0]).toMatchObject({ model: "gpt-4.1-mini", unknownCosts: 1 });
    expect(report.events[0]).toMatchObject({ estimatedCostUsd: null, costBasis: "wav_estimate" });
    expect(report.events[0]).not.toHaveProperty("pricingSnapshot");
    expect(JSON.stringify(report)).not.toContain("not-exposed");
  });
  it("reports unavailable metrics when the database fails", async () => {
    events.aggregate.mockRejectedValue(new Error("private database connection"));
    expect(await getAdminAiUsage(30)).toMatchObject({ available: false });
  });
  it("accepts only bounded periods and uses cursor pagination", async () => {
    expect(usageDays("1000000")).toBe(30);
    await getAdminAiUsage(90, "event-cursor");
    expect(events.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 51, skip: 1, cursor: { id: "event-cursor" } }));
  });
});
