import { describe, expect, it } from "vitest";
import {
  buildWhatsAppTemplateVariables,
  buildWhatsAppWebUrl,
  getWhatsAppTemplateDefinition,
  normalizeWhatsAppTemplateVariable,
  WHATSAPP_FREE_TEXT_MAX_LENGTH,
  whatsappMessageTemplates,
} from "@/constants/whatsapp-message-templates";
import { getWhatsAppTemplateDefaults, resolveWhatsAppTemplateValues } from "@/utils/whatsapp/template-values";
import { scheduledMessageSchema } from "@/utils/validators/scheduled-message";

describe("WhatsApp message templates", () => {
  it("normalizes variables and maps them in sequential Twilio order", () => {
    const template = getWhatsAppTemplateDefinition("patient_welcome");
    expect(template).toBeDefined();
    expect(buildWhatsAppTemplateVariables(template!, {
      patientName: " Ana  Souza ",
      professionalName: "Dra.\nMarina",
      freeText: "Tudo\tbem",
    })).toEqual({ "1": "Ana Souza", "2": "Dra. Marina", "3": "Tudo bem" });
    expect(normalizeWhatsAppTemplateVariable("a\n\n b")).toBe("a b");
  });

  it("enforces the documented Twilio variable limit", () => {
    const base = {
      patientId: "patient-1",
      channel: "whatsapp",
      templateKey: "personal_message",
      scheduledFor: "2026-10-25T12:00:00.000Z",
    };
    expect(scheduledMessageSchema.safeParse({
      ...base,
      templateValues: { freeText: "a".repeat(WHATSAPP_FREE_TEXT_MAX_LENGTH) },
    }).success).toBe(true);
    expect(scheduledMessageSchema.safeParse({
      ...base,
      templateValues: { freeText: "a".repeat(WHATSAPP_FREE_TEXT_MAX_LENGTH + 1) },
    }).success).toBe(false);
  });

  it("creates an encoded manual WhatsApp Web link", () => {
    expect(buildWhatsAppWebUrl("+55 (61) 99999-9999", "Olá, Ana!"))
      .toBe("https://wa.me/5561999999999?text=Ol%C3%A1%2C%20Ana!");
    expect(buildWhatsAppWebUrl("(61) 99999-9999", "Olá")).toContain("wa.me/5561999999999?");
    expect(buildWhatsAppWebUrl("(55) 99999-9999", "Olá")).toContain("wa.me/5555999999999?");
    expect(buildWhatsAppWebUrl("+1 567 381 2105", "Olá")).toContain("wa.me/15673812105?");
  });

  it("preserves registered copy and the original birthday envelope", () => {
    const values = { patientName: "Ana", professionalName: "Marina", freeText: "Até breve" };
    for (const template of whatsappMessageTemplates.slice(0, 5)) expect(template.render(values)).not.toContain("Mensagem do consultório:");
    expect(getWhatsAppTemplateDefinition("birthday_greeting")!.render(values)).toBe("Olá, Ana. O consultório de Marina preparou uma mensagem especial para você: Até breve. Se desejar, responda por aqui.");
  });

  it("prefills from the selected appointment and permits only template variable overrides", () => {
    const template = getWhatsAppTemplateDefinition("appointment_confirmation")!;
    const defaults = getWhatsAppTemplateDefaults("Ana", "Marina", { id: "a", date: "20/11/2026", time: "14:00", type: "Sessão individual", label: "Consulta" });
    const values = resolveWhatsAppTemplateValues(template, defaults, { patientName: "Aninha", professionalName: "Dra. Marina", appointmentDate: "2026-11-25", freeText: "Traga água", body: "Corpo adulterado" });
    expect(values).toMatchObject({ patientName: "Aninha", professionalName: "Dra. Marina", appointmentDate: "25/11/2026", appointmentTime: "14:00", appointmentType: "Sessão individual" });
    expect(values).not.toHaveProperty("body");
    expect(buildWhatsAppTemplateVariables(template, values)["1"]).toBe("Aninha");
  });

  it("rejects arbitrary scheduled WhatsApp bodies and unknown variables", () => {
    const base = { patientId: "patient-1", channel: "whatsapp", templateKey: "personal_message", scheduledFor: "2026-11-25T12:00:00.000Z", templateValues: { freeText: "Olá" } };
    expect(scheduledMessageSchema.safeParse({ ...base, body: "Texto totalmente livre" }).success).toBe(false);
    expect(scheduledMessageSchema.safeParse({ ...base, templateValues: { ...base.templateValues, unexpected: "x" } }).success).toBe(false);
    expect(scheduledMessageSchema.safeParse({ ...base, templateValues: { ...base.templateValues, professionalName: "a".repeat(81) } }).success).toBe(false);
  });
});
