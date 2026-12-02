import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkWhatsAppAssistantAction, disableWhatsAppAssistantAction, pairWhatsAppAssistantAction } from "@/actions/whatsapp-assistant";
import { DomainError } from "@/lib/errors/domain-errors";

const deps = vi.hoisted(() => ({ user: vi.fn(), pair: vi.fn(), disable: vi.fn(), find: vi.fn(), revalidate: vi.fn() }));
vi.mock("@/lib/auth/require-user", () => ({ requireUser: deps.user }));
vi.mock("@/services/assistant/assistant-binding", () => ({ startAssistantPairing: deps.pair, disableAssistant: deps.disable }));
vi.mock("@/lib/prisma", () => ({ prisma: { whatsAppAssistant: { findUnique: deps.find } } }));
vi.mock("next/cache", () => ({ revalidatePath: deps.revalidate }));

describe("WhatsApp assistant actions", () => {
  beforeEach(() => { vi.clearAllMocks(); deps.user.mockResolvedValue({ id: "owner" }); });

  it("requires explicit consent before generating a code", async () => {
    const form = new FormData(); form.set("phone", "11999999999");
    expect(await pairWhatsAppAssistantAction(form)).toMatchObject({ ok: false });
    expect(deps.pair).not.toHaveBeenCalled();
  });

  it("returns the owner's pairing code and expiry without claiming verification", async () => {
    const form = new FormData(); form.set("phone", "11999999999"); form.set("consent", "yes");
    const pairing = { message: "VINCULAR CODE", sender: "whatsapp:+15673812105", expiresAt: "2026-12-02T16:00:00Z" };
    deps.pair.mockResolvedValue(pairing);
    expect(await pairWhatsAppAssistantAction(form)).toMatchObject({ ok: true, pairing });
    expect(deps.pair).toHaveBeenCalledWith("owner", "11999999999");
  });

  it("checks only the authenticated owner and never treats an old verification as enabled", async () => {
    deps.find.mockResolvedValue({ enabled: false, verifiedAt: new Date(), phone: null });
    expect(await checkWhatsAppAssistantAction()).toMatchObject({ ok: true, enabled: false, verified: false });
    expect(deps.find).toHaveBeenCalledWith({ where: { userId: "owner" }, select: { enabled: true, verifiedAt: true, phone: true } });
    deps.find.mockResolvedValue({ enabled: true, verifiedAt: new Date(), phone: "whatsapp:+5511999999999" });
    expect(await checkWhatsAppAssistantAction()).toMatchObject({ ok: true, enabled: true, verified: true });
  });

  it("preserves actionable domain errors", async () => {
    deps.disable.mockRejectedValue(new DomainError("CONFIGURATION", "Configuração pendente."));
    expect(await disableWhatsAppAssistantAction()).toEqual({ ok: false, message: "Configuração pendente." });
  });

  it("returns a reference and logs no private exception on infrastructure failure", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      deps.find.mockRejectedValue(Object.assign(new Error("private phone/token"), { code: "P2021" }));
      const result = await checkWhatsAppAssistantAction();
      expect(result).toMatchObject({ ok: false, message: expect.stringMatching(/referência [a-f0-9]{8}/) });
      expect(JSON.stringify(log.mock.calls)).toContain("P2021");
      expect(JSON.stringify(log.mock.calls)).not.toContain("private phone/token");
      expect(JSON.stringify(result)).not.toContain("P2021");
    } finally { log.mockRestore(); }
  });
});
