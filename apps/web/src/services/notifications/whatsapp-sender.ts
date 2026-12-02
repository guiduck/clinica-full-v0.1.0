import { getWhatsAppConfig, isWhatsAppSandbox } from "./whatsapp-config";
import { toWhatsAppAddress } from "@/utils/whatsapp/addresses";

export type WhatsAppSendResult =
  | {
      ok: true;
      providerMessageId: string;
    }
  | {
      ok: false;
      failureReason: string;
      uncertain?: boolean;
    };

export type WhatsAppSender = {
  sendMessage?(input: {
    to: string;
    body: string;
  }): Promise<WhatsAppSendResult>;
  sendAppointmentConfirmationMessage(input: {
    to: string;
    body: string;
  }): Promise<WhatsAppSendResult>;
  sendTemplateMessage?(input: {
    to: string;
    contentSid: string;
    contentVariables: Readonly<Record<string, string>>;
  }): Promise<WhatsAppSendResult>;
};

export class TwilioWhatsAppSender implements WhatsAppSender {
  async sendAppointmentConfirmationMessage(input: {
    to: string;
    body: string;
  }): Promise<WhatsAppSendResult> {
    return this.sendMessage(input);
  }

  async sendMessage(input: {
    to: string;
    body: string;
  }): Promise<WhatsAppSendResult> {
    return this.sendRequest(input.to, { Body: input.body });
  }

  async sendTemplateMessage(input: {
    to: string;
    contentSid: string;
    contentVariables: Readonly<Record<string, string>>;
  }): Promise<WhatsAppSendResult> {
    if (isWhatsAppSandbox()) {
      return { ok: false, failureReason: "O Sandbox da Twilio não aceita os modelos personalizados da Clínica Full." };
    }
    return this.sendRequest(input.to, {
      ContentSid: input.contentSid,
      ContentVariables: JSON.stringify(input.contentVariables),
    });
  }

  private async sendRequest(
    to: string,
    content: Readonly<Record<string, string>>,
  ): Promise<WhatsAppSendResult> {
    const config = getWhatsAppConfig();

    if (!config) {
      return {
        ok: false,
        failureReason: "WhatsApp não configurado."
      };
    }

    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}/Messages.json`,
      {
        method: "POST",
        signal: AbortSignal.timeout(20_000),
        headers: {
          Authorization: `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          From: config.from,
          To: toWhatsAppAddress(to),
          ...content,
          ...(config.statusCallbackUrl
            ? { StatusCallback: config.statusCallbackUrl }
            : {}),
        })
      }
    );

    if (!response.ok) {
      // Never expose the provider's message: it can contain phone numbers or request data.
      let failureReason = "Falha operacional ao enviar WhatsApp.";
      try {
        const error = await response.json() as { code?: unknown };
        if (typeof error.code === "number" && Number.isInteger(error.code) && error.code >= 10000 && error.code <= 99999) {
          failureReason = `A Twilio recusou o envio (código ${error.code}). Confira esse código no Console Twilio antes de tentar novamente.`;
        }
      } catch { /* Non-JSON responses retain the safe generic reason. */ }
      return {
        ok: false,
        failureReason
      };
    }

    const data = (await response.json()) as { sid?: string };
    if (!data.sid) return { ok: false, uncertain: true, failureReason: "O provedor aceitou a requisição sem retornar um identificador. Verifique a entrega antes de reenviar." };

    return {
      ok: true,
      providerMessageId: data.sid
    };
  }
}
