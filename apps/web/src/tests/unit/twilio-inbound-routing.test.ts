import { beforeEach, describe, expect, it, vi } from "vitest";
import { handleTwilioWhatsAppWebhook } from "@/services/notifications/twilio-webhook";

const database = vi.hoisted(() => ({
  conversationMessage: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn() },
  patient: { findMany: vi.fn(), findUnique: vi.fn() },
  appNotification: { upsert: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: database }));
const params = () => new URLSearchParams({ MessageSid: "SM-test", From: "whatsapp:+5561999999999", To: "whatsapp:+14155238886", Body: "Olá" });

describe("Twilio inbound routing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    database.conversationMessage.findUnique.mockResolvedValue(null);
    database.conversationMessage.findFirst.mockResolvedValue(null);
    database.patient.findMany.mockResolvedValue([{ id: "p1", userId: "owner" }]);
    database.patient.findUnique.mockResolvedValue({ name: "Ana" });
    database.$transaction.mockImplementation((fn) => fn(database));
  });

  it("recognizes local Brazilian phones when the webhook includes +55", async () => {
    await handleTwilioWhatsAppWebhook(params());
    expect(database.patient.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { normalizedPhone: { in: ["5561999999999", "61999999999"] }, status: "ativo", whatsappConsent: true }, take: 2 }));
    expect(database.conversationMessage.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ userId: "owner", patientId: "p1", body: "Olá" }) }));
  });

  it("matches canonical and legacy outbound address formats before fallback", async () => {
    database.conversationMessage.findFirst.mockResolvedValue({ userId: "owner", patientId: "p1" });
    await handleTwilioWhatsAppWebhook(params());
    expect(database.conversationMessage.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ fromAddress: "whatsapp:+14155238886", toAddress: { in: ["whatsapp:+5561999999999", "5561999999999", "61999999999"] } }) }));
    expect(database.patient.findMany).not.toHaveBeenCalled();
  });

  it("does not attach an ambiguous phone to an arbitrary professional", async () => {
    database.patient.findMany.mockResolvedValue([{ id: "p1", userId: "owner" }, { id: "p2", userId: "other" }]);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await handleTwilioWhatsAppWebhook(params());
    expect(database.$transaction).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
