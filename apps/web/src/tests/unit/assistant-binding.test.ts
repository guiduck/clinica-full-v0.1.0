import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { routeAssistantInbound, startAssistantPairing } from "@/services/assistant/assistant-binding";
import { sha256 } from "@/services/documents/document-integrity";
import { decryptSensitiveValue } from "@/lib/security/encryption";

const database = vi.hoisted(() => ({ whatsAppAssistant: { findFirst: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), updateMany: vi.fn(), update: vi.fn(), upsert: vi.fn() }, assistantJob: { upsert: vi.fn() }, $queryRaw: vi.fn(), $transaction: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: database }));

describe("assistant ownership pairing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("TWILIO_ACCOUNT_SID", "AC" + "a".repeat(32));
    vi.stubEnv("TWILIO_AUTH_TOKEN", "test-token");
    vi.stubEnv("TWILIO_WHATSAPP_FROM", "whatsapp:+15673812105");
    vi.stubEnv("SENSITIVE_DATA_ENCRYPTION_KEY", "a".repeat(64));
    database.$transaction.mockImplementation((run) => run(database));
    database.whatsAppAssistant.findFirst.mockResolvedValue(null);
    database.whatsAppAssistant.findUnique.mockResolvedValue(null);
    database.whatsAppAssistant.findMany.mockResolvedValue([]);
    database.whatsAppAssistant.updateMany.mockResolvedValue({ count: 1 });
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

  const code = "A".repeat(20);
  const inbound = (from = "whatsapp:+556188887777", body = `VINCULAR ${code}`) => new URLSearchParams({ From: from, To: "whatsapp:+15673812105", MessageSid: "SM-test", Body: body });
  function pending() {
    database.whatsAppAssistant.findUnique.mockResolvedValue({ id: "binding", pendingPhone: "whatsapp:+5561988887777", pairingHash: sha256(code), pairingExpiresAt: new Date(Date.now() + 600_000) });
  }
  it("pairs a Brazilian provider ID without ninth digit and replies to that exact address", async () => {
    pending();
    expect(await routeAssistantInbound(inbound())).toBe(true);
    expect(database.whatsAppAssistant.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ pendingPhone: { in: ["whatsapp:+556188887777", "whatsapp:+5561988887777"] } }), data: expect.objectContaining({ phone: "whatsapp:+556188887777", enabled: true }) }));
    const payload = database.assistantJob.upsert.mock.calls[0][0].create.encryptedPayload;
    expect(decryptSensitiveValue<{ to: string }>(payload).to).toBe("whatsapp:+556188887777");
  });
  it("still rejects another area code, expired code or unknown code", async () => {
    pending(); await routeAssistantInbound(inbound("whatsapp:+556288887777"));
    database.whatsAppAssistant.findUnique.mockResolvedValue({ pendingPhone: "whatsapp:+5561988887777", pairingExpiresAt: new Date(Date.now() - 1) });
    await routeAssistantInbound(inbound());
    database.whatsAppAssistant.findUnique.mockResolvedValue(null); await routeAssistantInbound(inbound());
    expect(database.whatsAppAssistant.updateMany).not.toHaveBeenCalled(); expect(database.assistantJob.upsert).not.toHaveBeenCalled();
  });
  it("checks ownership aliases at activation and refuses a different account", async () => {
    pending(); database.whatsAppAssistant.findFirst.mockResolvedValue({ id: "other-binding" });
    await routeAssistantInbound(inbound());
    expect(database.$queryRaw).toHaveBeenCalledOnce();
    expect(database.whatsAppAssistant.updateMany).not.toHaveBeenCalled(); expect(database.assistantJob.upsert).not.toHaveBeenCalled();
  });
  it("does not duplicate the acknowledgement when the atomic activation loses a race", async () => {
    pending(); database.whatsAppAssistant.updateMany.mockResolvedValue({ count: 0 });
    await routeAssistantInbound(inbound()); expect(database.assistantJob.upsert).not.toHaveBeenCalled();
  });
  it("routes verified aliases but refuses ambiguous ownership", async () => {
    database.whatsAppAssistant.findMany.mockResolvedValue([{ id: "binding", phone: "whatsapp:+5561988887777" }]);
    expect(await routeAssistantInbound(inbound(undefined, "MENU"))).toBe(true);
    expect(database.assistantJob.upsert).toHaveBeenCalledOnce();
    database.assistantJob.upsert.mockClear();
    database.whatsAppAssistant.findMany.mockResolvedValue([{ id: "one" }, { id: "two" }]);
    expect(await routeAssistantInbound(inbound(undefined, "MENU"))).toBe(true);
    expect(database.assistantJob.upsert).not.toHaveBeenCalled();
  });
});
