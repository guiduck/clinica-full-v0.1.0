import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { scheduleCustomMessage } from "@/services/messages/schedule-message";
import { scheduledMessageSchema } from "@/utils/validators/scheduled-message";

const findPatient = vi.hoisted(() => vi.fn());
const createMessage = vi.hoisted(() => vi.fn());
const enqueue = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ prisma: { patient: { findFirst: findPatient } } }));
vi.mock("@/services/messages/scheduled-messages", () => ({ createScheduledMessage: createMessage, enqueueCommittedMessages: enqueue }));

describe("schedule template message", () => {
  afterEach(() => vi.unstubAllEnvs());
  beforeEach(() => {
    vi.stubEnv("TWILIO_ACCOUNT_SID", "AC123");
    vi.stubEnv("TWILIO_AUTH_TOKEN", "token");
    vi.stubEnv("TWILIO_WHATSAPP_FROM", "whatsapp:+15673812105");
    vi.stubEnv("TWILIO_TEMPLATE_PERSONAL_MESSAGE", "HX123");
    findPatient.mockReset().mockResolvedValue({ id: "p1", name: "Ana", normalizedPhone: "5561999999999", whatsappConsent: true, user: { name: "Dra. Marina" } });
    createMessage.mockReset().mockResolvedValue({ id: "m1", scheduledFor: new Date() });
    enqueue.mockReset();
  });
  const input = () => scheduledMessageSchema.parse({ patientId: "p1", channel: "whatsapp", templateKey: "personal_message", templateValues: { patientName: "Aninha", professionalName: "Marina", freeText: "Até breve" }, scheduledFor: new Date(Date.now() + 60_000).toISOString() });

  it("persists the same rendered text and numbered variables shown in preview", async () => {
    await scheduleCustomMessage("owner", input());
    expect(findPatient).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "p1", userId: "owner", status: "ativo" } }));
    expect(createMessage).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ providerTemplateId: "HX123", templateVariables: { "1": "Aninha", "2": "Marina", "3": "Até breve" }, bodyText: "Olá, Aninha. O consultório de Marina enviou esta mensagem para você: Até breve. Para continuar a conversa, responda por aqui." }));
    expect(enqueue).toHaveBeenCalledOnce();
    vi.unstubAllEnvs();
  });

  it("refuses custom-template jobs in the Sandbox before persistence", async () => {
    vi.stubEnv("TWILIO_WHATSAPP_FROM", "whatsapp:+14155238886");
    await expect(scheduleCustomMessage("owner", input())).rejects.toThrow("Sandbox");
    expect(createMessage).not.toHaveBeenCalled();
    expect(enqueue).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });
});
