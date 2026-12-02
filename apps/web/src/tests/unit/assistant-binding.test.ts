import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startAssistantPairing } from "@/services/assistant/assistant-binding";

const database = vi.hoisted(() => ({ whatsAppAssistant: { findFirst: vi.fn(), findUnique: vi.fn(), upsert: vi.fn() }, $transaction: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: database }));

describe("assistant ownership pairing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("TWILIO_ACCOUNT_SID", "AC" + "a".repeat(32));
    vi.stubEnv("TWILIO_AUTH_TOKEN", "test-token");
    vi.stubEnv("TWILIO_WHATSAPP_FROM", "whatsapp:+15673812105");
    database.$transaction.mockImplementation((run) => run(database));
    database.whatsAppAssistant.findFirst.mockResolvedValue(null);
    database.whatsAppAssistant.findUnique.mockResolvedValue(null);
  });
  afterEach(() => vi.unstubAllEnvs());

  it("rejects a production Sandbox before persisting a pairing code", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("TWILIO_WHATSAPP_FROM", "whatsapp:+14155238886");
    await expect(startAssistantPairing("owner", "11988887777")).rejects.toMatchObject({ code: "CONFIGURATION" });
    expect(database.whatsAppAssistant.upsert).not.toHaveBeenCalled();
  });
  it("returns a real expiry while persisting only a hash and resetting old verification", async () => {
    const before = Date.now();
    const result = await startAssistantPairing("owner", "(11) 98888-7777");
    expect(result.message).toMatch(/^VINCULAR [A-F0-9]{20}$/);
    expect(new Date(result.expiresAt).getTime()).toBeGreaterThanOrEqual(before + 600_000);
    const data = database.whatsAppAssistant.upsert.mock.calls[0][0].create;
    expect(data).toMatchObject({ userId: "owner", pendingPhone: "whatsapp:+5511988887777", enabled: false, verifiedAt: null });
    expect(data.pairingHash).not.toContain(result.code);
    expect(data.pairingHash).toHaveLength(64);
  });
  it("rejects an occupied phone without disabling or replacing a pairing", async () => {
    database.whatsAppAssistant.findFirst.mockResolvedValue({ userId: "someone-else" });
    await expect(startAssistantPairing("owner", "11988887777")).rejects.toMatchObject({ code: "DUPLICATE" });
    expect(database.$transaction).not.toHaveBeenCalled();
    expect(database.whatsAppAssistant.upsert).not.toHaveBeenCalled();
  });
});
