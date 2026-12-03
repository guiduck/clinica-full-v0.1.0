import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/errors/domain-errors";
import { encryptSensitiveValue } from "@/lib/security/encryption";
import { sha256 } from "@/services/documents/document-integrity";
import { getWhatsAppConfig, isWhatsAppSandbox } from "@/services/notifications/whatsapp-config";
import { toWhatsAppAddress, whatsAppAddressCandidates } from "@/utils/whatsapp/addresses";
import { ASSISTANT_CONSENT_VERSION } from "@/constants/legal";
import { ASSISTANT_MENU } from "@/constants/whatsapp-assistant";
import type { AssistantInbound } from "@/types/whatsapp-assistant";

export async function startAssistantPairing(userId: string, phone: string) {
  if (!getWhatsAppConfig()) throw new DomainError("CONFIGURATION", "O administrador precisa configurar a Twilio antes de ativar o assistente.");
  if (process.env.NODE_ENV === "production" && isWhatsAppSandbox()) throw new DomainError("CONFIGURATION", "O assistente ainda está em configuração de testes. O administrador precisa selecionar o número de produção antes de ativá-lo.");
  const digits = phone.replace(/\D/g, "");
  if (!/^[1-9]{2}\d{8,9}$/.test(digits)) throw new DomainError("VALIDATION", "Informe seu telefone brasileiro com DDD, sem o código do país.");
  const canonical = toWhatsAppAddress(digits);
  const occupied = await prisma.whatsAppAssistant.findFirst({ where: { phone: { in: whatsAppAddressCandidates(canonical) }, userId: { not: userId } } });
  if (occupied) throw new DomainError("DUPLICATE", "Este telefone já está vinculado a outra conta.");
  // Re-pairing must not revive commands queued for a previous authorization.
  await disableAssistant(userId);
  const code = randomBytes(10).toString("hex").toUpperCase();
  const expiresAt = new Date(Date.now() + 10 * 60_000);
  const data = { pendingPhone: canonical, pairingHash: sha256(code), pairingExpiresAt: expiresAt, enabled: false, verifiedAt: null, phone: null, encryptedState: null, stateExpiresAt: null, consentVersion: ASSISTANT_CONSENT_VERSION };
  await prisma.whatsAppAssistant.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  return { code, sender: getWhatsAppConfig()!.from, message: `VINCULAR ${code}`, expiresAt: expiresAt.toISOString() };
}

export async function disableAssistant(userId: string) {
  await prisma.$transaction(async (tx) => {
    const assistant = await tx.whatsAppAssistant.findUnique({ where: { userId } });
    if (!assistant) return;
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${assistant.id}))::text`;
    await tx.whatsAppAssistant.update({ where: { id: assistant.id }, data: { enabled: false, phone: null, pendingPhone: null, pairingHash: null, pairingExpiresAt: null, encryptedState: null, stateExpiresAt: null } });
    await tx.assistantJob.updateMany({ where: { assistantId: assistant.id, status: "pending" }, data: { status: "canceled", encryptedPayload: "" } });
  });
}

// Called only after the route verifies Twilio's signature. Patient routing happens afterwards.
export async function routeAssistantInbound(params: URLSearchParams): Promise<boolean> {
  const config = getWhatsAppConfig();
  if (!config) return false;
  const from = params.get("From"); const to = params.get("To"); const sid = params.get("MessageSid") || params.get("SmsSid");
  if (!from || !to || !sid || toWhatsAppAddress(to) !== config.from) return false;
  const body = (params.get("ButtonPayload") || params.get("Body") || "").trim();
  if (!body && !Number(params.get("NumMedia"))) return false;
  const phone = toWhatsAppAddress(from);
  const phoneCandidates = whatsAppAddressCandidates(from);
  const pairing = /^VINCULAR\s+([A-F\d]{20})$/i.exec(body);
  if (pairing) {
    const binding = await prisma.whatsAppAssistant.findUnique({ where: { pairingHash: sha256(pairing[1].toUpperCase()) } });
    if (!binding || !binding.pendingPhone || !phoneCandidates.includes(binding.pendingPhone) || !binding.pairingExpiresAt || binding.pairingExpiresAt <= new Date()) return true;
    await prisma.$transaction(async (tx) => {
      const ownershipKey = phoneCandidates.slice().sort()[0];
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`assistant-phone:${ownershipKey}`}))::text`;
      const occupied = await tx.whatsAppAssistant.findFirst({ where: { phone: { in: phoneCandidates }, id: { not: binding.id } }, select: { id: true } });
      if (occupied) return;
      const activated = await tx.whatsAppAssistant.updateMany({ where: { id: binding.id, pairingHash: binding.pairingHash, pairingExpiresAt: { gt: new Date() }, pendingPhone: { in: phoneCandidates } }, data: { phone, enabled: true, verifiedAt: new Date(), pairingHash: null, pairingExpiresAt: null, pendingPhone: null, lastInboundAt: new Date() } });
      if (!activated.count) return;
      await tx.assistantJob.upsert({ where: { dedupeKey: `pairing-${sid}` }, create: {
        assistantId: binding.id, dedupeKey: `pairing-${sid}`, direction: "outbound",
        encryptedPayload: encryptSensitiveValue({ to: phone, body: `WhatsApp vinculado à sua conta.\n\n${ASSISTANT_MENU}` }),
      }, update: {} });
    });
    return true;
  }
  if (/^VINCULAR\b/i.test(body)) return true;
  const bindings = await prisma.whatsAppAssistant.findMany({ where: { phone: { in: phoneCandidates }, enabled: true, verifiedAt: { not: null } }, take: 2 });
  if (bindings.length > 1) return true;
  const binding = bindings[0];
  if (!binding) return false;
  const mediaCount = Number(params.get("NumMedia") || 0);
  const mediaType = params.get("MediaContentType0") ?? "";
  const isAudio = ["audio/ogg", "audio/mpeg", "audio/mp4", "audio/aac", "audio/amr", "audio/wav", "audio/webm"].includes(mediaType.split(";")[0]);
  const inbound: AssistantInbound = {
    body: body.slice(0, 6000), from: phone, to, receivedAt: new Date().toISOString(),
    mediaUrl: mediaCount === 1 && isAudio ? params.get("MediaUrl0") ?? undefined : undefined,
    mediaType, unsupportedMedia: mediaCount > 0 && (mediaCount !== 1 || !isAudio),
  };
  await prisma.$transaction(async (tx) => {
    await tx.assistantJob.upsert({ where: { dedupeKey: `inbound-${sid}` }, create: {
      assistantId: binding.id, dedupeKey: `inbound-${sid}`, direction: "inbound", encryptedPayload: encryptSensitiveValue(inbound), providerMessageId: sid,
    }, update: {} });
    await tx.whatsAppAssistant.update({ where: { id: binding.id }, data: { lastInboundAt: new Date() } });
  });
  return true;
}
