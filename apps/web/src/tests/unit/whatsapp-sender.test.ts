import { afterEach, describe, expect, it, vi } from "vitest";
import { getWhatsAppConfig } from "@/services/notifications/whatsapp-config";
import { TwilioWhatsAppSender } from "@/services/notifications/whatsapp-sender";

describe("whatsapp sender", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("returns null config when provider variables are missing", () => {
    expect(getWhatsAppConfig({} as NodeJS.ProcessEnv)).toBeNull();
  });

  it("sends through Twilio when configured", async () => {
    vi.stubEnv("TWILIO_ACCOUNT_SID", "AC123");
    vi.stubEnv("TWILIO_AUTH_TOKEN", "secret-token");
    vi.stubEnv("TWILIO_WHATSAPP_FROM", "whatsapp:+14155238886");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue({ sid: "SM123" })
      })
    );

    const result = await new TwilioWhatsAppSender().sendAppointmentConfirmationMessage({
      to: "5511999999999",
      body: "Mensagem"
    });

    expect(result).toEqual({ ok: true, providerMessageId: "SM123" });
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/Accounts/AC123/Messages.json"),
      expect.objectContaining({
        method: "POST"
      })
    );
  });

  it("returns safe failure result when Twilio rejects the request", async () => {
    vi.stubEnv("TWILIO_ACCOUNT_SID", "AC123");
    vi.stubEnv("TWILIO_AUTH_TOKEN", "secret-token");
    vi.stubEnv("TWILIO_WHATSAPP_FROM", "whatsapp:+14155238886");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false
      })
    );

    const result = await new TwilioWhatsAppSender().sendAppointmentConfirmationMessage({
      to: "5511999999999",
      body: "Mensagem"
    });

    expect(result).toEqual({ ok: false, failureReason: "Falha operacional ao enviar WhatsApp." });
  });

  it("sends approved content without a free-form Body", async () => {
    vi.stubEnv("TWILIO_ACCOUNT_SID", "AC123");
    vi.stubEnv("TWILIO_AUTH_TOKEN", "secret-token");
    vi.stubEnv("TWILIO_WHATSAPP_FROM", "whatsapp:+15673812105");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({ sid: "SM-TEMPLATE" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await new TwilioWhatsAppSender().sendTemplateMessage({
      to: "5511999999999",
      contentSid: "HX123",
      contentVariables: { "1": "Ana", "2": "Dra. Marina" },
    });

    expect(result).toEqual({ ok: true, providerMessageId: "SM-TEMPLATE" });
    const options = fetchMock.mock.calls[0]?.[1] as { body: URLSearchParams };
    expect(options.body.get("ContentSid")).toBe("HX123");
    expect(options.body.get("ContentVariables")).toBe(JSON.stringify({ "1": "Ana", "2": "Dra. Marina" }));
    expect(options.body.has("Body")).toBe(false);
    expect(options.body.get("To")).toBe("whatsapp:+5511999999999");
  });

  it("includes only the provider error code without exposing its sensitive message", async () => {
    vi.stubEnv("TWILIO_ACCOUNT_SID", "AC123");
    vi.stubEnv("TWILIO_AUTH_TOKEN", "secret-token");
    vi.stubEnv("TWILIO_WHATSAPP_FROM", "whatsapp:+15673812105");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ code: 63007, message: "private phone and token" }), { status: 400 })));
    const result = await new TwilioWhatsAppSender().sendMessage({ to: "5511999999999", body: "Private text" });
    expect(result).toMatchObject({ ok: false, failureReason: expect.stringContaining("63007") });
    expect(JSON.stringify(result)).not.toContain("private phone");
    expect(JSON.stringify(result)).not.toContain("secret-token");
  });

  it("does not display malformed provider codes", async () => {
    vi.stubEnv("TWILIO_ACCOUNT_SID", "AC123");
    vi.stubEnv("TWILIO_AUTH_TOKEN", "secret-token");
    vi.stubEnv("TWILIO_WHATSAPP_FROM", "whatsapp:+15673812105");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ code: "private content" }), { status: 400 })));
    const result = await new TwilioWhatsAppSender().sendMessage({ to: "5511999999999", body: "Private text" });
    expect(result).toEqual({ ok: false, failureReason: "Falha operacional ao enviar WhatsApp." });
  });

  it("rejects custom templates in the Sandbox before calling Twilio", async () => {
    vi.stubEnv("TWILIO_WHATSAPP_FROM", "whatsapp:+14155238886");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const result = await new TwilioWhatsAppSender().sendTemplateMessage({ to: "5511999999999", contentSid: "HX123", contentVariables: {} });
    expect(result.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not register a localhost URL as a delivery callback", () => {
    expect(getWhatsAppConfig({ NODE_ENV: "test", TWILIO_ACCOUNT_SID: "AC123", TWILIO_AUTH_TOKEN: "token", TWILIO_WHATSAPP_FROM: "whatsapp:+14155238886", NEXT_PUBLIC_APP_URL: "http://localhost:3000" })?.statusCallbackUrl).toBeNull();
  });
});
