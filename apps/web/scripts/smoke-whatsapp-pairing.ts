import "./load-script-env";
import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { startAssistantPairing, routeAssistantInbound } from "@/services/assistant/assistant-binding";
import { decryptSensitiveValue } from "@/lib/security/encryption";

async function main() {
  const db = new URL(process.env.DATABASE_URL || "");
  assert(["127.0.0.1", "localhost"].includes(db.hostname));
  assert.equal(db.pathname, "/clinica_agil");
  assert.notEqual(process.env.NODE_ENV, "production");
  process.env.TWILIO_ACCOUNT_SID = "AC" + "a".repeat(32);
  process.env.TWILIO_AUTH_TOKEN = "synthetic-local-only";
  process.env.TWILIO_WHATSAPP_FROM = "whatsapp:+15673812105";
  const suffix = randomBytes(8).toString("hex");
  const subscriber = `8${randomInt(1000000, 10000000)}`;
  const providerPhone = `whatsapp:+5561${subscriber}`;
  const localPhone = `619${subscriber}`;
  const userIds: string[] = [];
  const inbound = (message: string, id: string, from = providerPhone) => new URLSearchParams({ From: from, To: process.env.TWILIO_WHATSAPP_FROM!, MessageSid: `SM-synthetic-${suffix}-${id}`, Body: message });
  try {
    for (const role of ["a", "b"]) {
      const user = await prisma.user.create({ data: { name: "Fixture local de vínculo", email: `smoke-pairing-${suffix}-${role}@example.invalid` }, select: { id: true } });
      userIds.push(user.id);
    }
    const first = await startAssistantPairing(userIds[0], localPhone);
    const second = await startAssistantPairing(userIds[1], localPhone);
    await routeAssistantInbound(inbound(first.message, "wrong-ddd", `whatsapp:+5562${subscriber}`));
    assert.equal(await prisma.whatsAppAssistant.count({ where: { userId: { in: userIds }, enabled: true } }), 0);
    await Promise.all([routeAssistantInbound(inbound(first.message, "first")), routeAssistantInbound(inbound(second.message, "second"))]);
    const active = await prisma.whatsAppAssistant.findMany({ where: { userId: { in: userIds }, enabled: true } });
    assert.equal(active.length, 1, "Um telefone e seus aliases só podem ativar uma conta.");
    assert.equal(active[0].phone, providerPhone);
    assert.equal(await prisma.assistantJob.count({ where: { assistantId: active[0].id } }), 1);
    const acknowledgement = await prisma.assistantJob.findFirstOrThrow({ where: { assistantId: active[0].id } });
    assert.equal(decryptSensitiveValue<{ to: string }>(acknowledgement.encryptedPayload).to, providerPhone);
    await routeAssistantInbound(inbound(first.message, "repeat-first"));
    await routeAssistantInbound(inbound(second.message, "repeat-second"));
    assert.equal(await prisma.assistantJob.count({ where: { assistantId: active[0].id } }), 1);
    await routeAssistantInbound(inbound("MENU", "menu", `whatsapp:+55${localPhone}`));
    assert.equal(await prisma.assistantJob.count({ where: { assistantId: active[0].id, direction: "inbound" } }), 1);
    const next = await startAssistantPairing(active[0].userId, localPhone);
    await prisma.whatsAppAssistant.update({ where: { id: active[0].id }, data: { pairingExpiresAt: new Date(Date.now() - 1000) } });
    await routeAssistantInbound(inbound(next.message, "expired"));
    assert.equal(await prisma.whatsAppAssistant.count({ where: { userId: { in: userIds }, enabled: true } }), 0);
    console.info("PASS — PostgreSQL local: nono dígito, resposta ao ID do provedor, código expirado, DDD diferente, deduplicação e duas contas concorrentes. Nenhuma mensagem foi enviada.");
  } finally {
    for (const id of userIds) await prisma.user.delete({ where: { id } });
    await prisma.$disconnect();
  }
}
void main().catch(() => { console.error("Smoke de vínculo falhou; nenhum conteúdo, código ou segredo foi exibido."); process.exitCode = 1; });
