import "./load-script-env";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { Worker } from "bullmq/dist/esm/classes/worker";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { sha256 } from "@/services/documents/document-integrity";
import { getEditableDocument, saveGeneratedDocument, uploadPatientDocument } from "@/services/documents/patient-documents";
import { requestDocumentSignature, sendSigningCode, verifySigningCode, signDocument, signingCookieName } from "@/services/documents/document-signatures";
import { readPrivateObject } from "@/services/storage/r2-storage";
import { generatePaymentReceipt } from "@/services/documents/document-receipts";
import { disableAssistant, startAssistantPairing, routeAssistantInbound } from "@/services/assistant/assistant-binding";
import { ASSISTANT_QUEUE, closeAssistantQueue, recoverAssistantJobs } from "@/services/assistant/assistant-queue";
import { processAssistantJob } from "@/services/assistant/assistant-processor";
import { createRedisConnection } from "@/services/messages/message-queue";
import { decryptSensitiveValue } from "@/lib/security/encryption";
import type { AssistantState } from "@/types/whatsapp-assistant";
import { LEGAL_VERSION } from "@/constants/legal";

if (process.env.NODE_ENV === "production" || process.env.DOCUMENT_STORAGE_DRIVER !== "local") throw new Error("Este smoke exige desenvolvimento e DOCUMENT_STORAGE_DRIVER=local.");
const databaseUrl = new URL(process.env.DATABASE_URL!);
if (!["localhost", "127.0.0.1"].includes(databaseUrl.hostname)) throw new Error("Este smoke só pode gravar em banco local.");

// Only provider HTTP boundaries are replaced. PostgreSQL, Redis, BullMQ, encryption,
// PDF generation and private file storage are real. No message leaves this process.
const originalFetch = globalThis.fetch;
let signingCode = "";
const fields = ["name", "phone", "email", "cpf", "birthDate", "description", "value", "date", "dueDate", "category", "status"];
const testAudio = spawnSync(process.env.FFMPEG_PATH || "ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "sine=frequency=440:duration=1", "-c:a", "libopus", "-f", "ogg", "pipe:1"], { windowsHide: true });
assert.equal(testAudio.status, 0, "FFmpeg deve conseguir gerar e converter o áudio OGG do teste.");
globalThis.fetch = async (input, options) => {
  const url = String(input);
  if (url.includes("api.sendgrid.com") || url.includes("api.resend.com")) {
    const body = String(options?.body); signingCode = /\b(\d{6})\b/.exec(body)?.[1] ?? "";
    return new Response(JSON.stringify({ id: "smoke-mail" }), { headers: { "content-type": "application/json", "x-message-id": "smoke-mail" } });
  }
  if (url.includes("api.twilio.com") && url.endsWith("/Messages.json")) return Response.json({ sid: `SM${randomBytes(16).toString("hex")}` });
  if (url.includes("api.twilio.com") && url.includes("/Media/")) return new Response(testAudio.stdout, { headers: { "Content-Type": "audio/ogg" } });
  if (url === "https://api.openai.com/v1/audio/transcriptions") return Response.json({ text: "Despesa de aluguel de 750 reais, prevista para 11/11/2026." });
  if (url === "https://api.openai.com/v1/responses") {
    const body = JSON.parse(String(options?.body)) as { instructions: string };
    let extracted = { description: "Sessão de teste", value: "180,50", date: "11/11/2026", status: "efetivado" } as Record<string, string>;
    if (body.instructions.includes("operação paciente")) extracted = { name: "Paciente pelo WhatsApp", phone: "11911112222", email: "paciente-whatsapp@example.invalid", birthDate: "1990-05-20" };
    if (body.instructions.includes("operação despesa")) extracted = { description: "Aluguel", value: "750,00", date: "11/11/2026", status: "previsto" };
    return Response.json({ output: [{ content: [{ type: "output_text", text: JSON.stringify({ ...Object.fromEntries(fields.map((field) => [field, null])), ...extracted }) }] }] });
  }
  throw new Error(`O smoke bloqueou acesso externo não simulado: ${new URL(url).hostname}`);
};
process.env.TWILIO_ACCOUNT_SID = `AC${"a".repeat(32)}`;
process.env.TWILIO_AUTH_TOKEN = "smoke-only-not-real";
process.env.TWILIO_WHATSAPP_FROM = "whatsapp:+15673812105";
process.env.OPENAI_API_KEY = "smoke-only-not-real";
process.env.EMAIL_PROVIDER = "resend"; process.env.RESEND_API_KEY = "smoke-only-not-real"; process.env.EMAIL_FROM = "noreply@example.invalid";

async function eventually<T>(read: () => Promise<T>, predicate: (value: T) => boolean) {
  const deadline = Date.now() + 25_000;
  while (Date.now() < deadline) {
    const value = await read(); if (predicate(value)) return value;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error("O processamento local não terminou no prazo.");
}

async function main() {
  const previous = await prisma.user.findMany({ where: { name: "Profissional de validação local", email: { startsWith: "smoke-", endsWith: "@example.invalid" } }, select: { id: true } });
  for (const account of previous) await disableAssistant(account.id);
  const suffix = randomBytes(5).toString("hex");
  const user = await prisma.user.create({ data: {
    name: "Profissional de validação local", email: `smoke-${suffix}@example.invalid`, council: "CRP 01/00000",
    emailVerifiedAt: new Date(), legalAcceptances: { create: { version: LEGAL_VERSION } },
    uiPreference: { create: { onboardingCompletedAt: new Date() } },
  } });
  const patient = await prisma.patient.create({ data: { userId: user.id, name: "Paciente de validação", phone: "11900000001", normalizedPhone: "11900000001", email: "paciente@example.invalid", birthDate: new Date("1990-05-20T12:00:00Z") } });
  const draft = { patientId: patient.id, title: "Contrato de atendimento — validação", content: "CONTRATO DE PRESTAÇÃO DE SERVIÇOS\n\nPaciente: Paciente de validação.\nProfissional: Profissional de validação local, CRP 01/00000.\n\nAs partes acordam sessões semanais com duração de 50 minutos. O valor por sessão é R$ 180,50, por Pix. Remarcações devem ser solicitadas com antecedência de 24 horas, ressalvadas situações justificadas.\n\nAs informações são protegidas por sigilo profissional e pela LGPD. O paciente recebeu informações sobre objetivos e limites do atendimento, canais de contato e condições de encerramento.\n\nAs partes aceitam a assinatura eletrônica simples desta versão.\n\nDocumento com dados fictícios, exclusivo para validação local.\n\nSão Paulo, 11/11/2026." };
  const first = await saveGeneratedDocument(user.id, draft);
  const second = await saveGeneratedDocument(user.id, { ...draft, content: draft.content + "\n\nVersão revisada para confirmação.", previousDocumentId: first.id });
  const original = await prisma.patientDocument.findUniqueOrThrow({ where: { id: first.id } });
  const revised = await prisma.patientDocument.findUniqueOrThrow({ where: { id: second.id } });
  assert.equal(revised.rootId, original.rootId); assert.equal(revised.version, 2); assert.notEqual(original.sha256, revised.sha256);
  assert.equal((await getEditableDocument(user.id, second.id)).content.includes("Versão revisada"), true);
  await assert.rejects(() => getEditableDocument("other-owner", second.id));
  const request = await requestDocumentSignature(user.id, second.id);
  const token = request.url.split("/").pop()!;
  await sendSigningCode(token); assert.equal(signingCode.length, 6);
  await assert.rejects(() => verifySigningCode(token, signingCode === "000000" ? "999999" : "000000"));
  const verification = await verifySigningCode(token, signingCode);
  await assert.rejects(() => verifySigningCode(token, signingCode));
  const signature = await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="180"><path d="M35 130 Q90 15 120 100 T220 90 Q280 20 300 110 T420 75 L520 100" fill="none" stroke="#172f32" stroke-width="4"/></svg>')).png().toBuffer();
  await signDocument(token, verification.secret, { signerName: patient.name, accepted: true, signature: `data:image/png;base64,${signature.toString("base64")}` }, { ip: "127.0.0.1", userAgent: "Local smoke test" });
  const signed = await prisma.documentSignatureRequest.findUniqueOrThrow({ where: { documentId: second.id } });
  assert.ok(signed.signedStorageKey); assert.ok(signed.encryptedEvidence);
  const bytes = await readPrivateObject(signed.signedStorageKey, user.id);
  assert.equal(sha256(bytes), signed.signedSha256);
  const originalBytes = await readPrivateObject(revised.storageKey, user.id);
  assert.equal((await PDFDocument.load(bytes)).getPageCount(), (await PDFDocument.load(originalBytes)).getPageCount() + 1);
  await assert.rejects(() => requestDocumentSignature(user.id, second.id));
  await uploadPatientDocument(user.id, patient.id, new File([Buffer.from(originalBytes)], "arquivo-enviado.pdf", { type: "application/pdf" }));
  console.info("OK — documentos: gravação, edição/versionamento, isolamento, upload, OTP, assinatura, hashes e preservação do original.");

  const pairing = await startAssistantPairing(user.id, "11933334444");
  const from = "whatsapp:+5511933334444";
  const webhook = async (body: string, sid = `SM${randomBytes(16).toString("hex")}`, audio = false) => {
    assert.equal(await routeAssistantInbound(new URLSearchParams({ From: from, To: process.env.TWILIO_WHATSAPP_FROM!, MessageSid: sid, Body: body,
      ...(audio ? { NumMedia: "1", MediaContentType0: "audio/ogg", MediaUrl0: `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages/${sid}/Media/ME${"c".repeat(32)}` } : {}),
    })), true);
    await recoverAssistantJobs();
    return sid;
  };
  await webhook(pairing.message);
  const connection = createRedisConnection(); assert.ok(connection);
  const worker = new Worker(ASSISTANT_QUEUE, async (job) => processAssistantJob(String(job.data.id)), { connection, concurrency: 1 });
  worker.on("error", () => undefined);
  let recovering: Promise<void> | null = null;
  const timer = setInterval(() => { if (recovering) return; recovering = recoverAssistantJobs().finally(() => { recovering = null; }); }, 250);
  const processMessage = async (body: string, audio = false) => {
    const sid = await webhook(body, undefined, audio);
    await eventually(() => prisma.assistantJob.findUnique({ where: { dedupeKey: `inbound-${sid}` } }), (job) => job?.status === "done");
    return sid;
  };
  try {
    await processMessage("2"); await processMessage("Recebi 180,50 de sessão em 11/11/2026");
    assert.equal(await prisma.financeEntry.count({ where: { userId: user.id } }), 0);
    const assistant = await prisma.whatsAppAssistant.findUniqueOrThrow({ where: { userId: user.id } });
    const state = decryptSensitiveValue<AssistantState>(assistant.encryptedState!);
    await processMessage("sim"); assert.equal(await prisma.financeEntry.count({ where: { userId: user.id } }), 0);
    const sid = await processMessage(`CONFIRMAR ${state.confirmationCode}`);
    await webhook(`CONFIRMAR ${state.confirmationCode}`, sid);
    const entries = await prisma.financeEntry.findMany({ where: { userId: user.id } }); assert.equal(entries.length, 1); assert.equal(entries[0].valueCents, 18050);
    assert.equal(await prisma.financeEntryEvent.count({ where: { entryId: entries[0].id } }), 1);
    await processMessage("1"); await processMessage("Paciente pelo WhatsApp, 11911112222");
    assert.equal(await prisma.patient.count({ where: { userId: user.id } }), 1);
    const pending = await prisma.whatsAppAssistant.findUniqueOrThrow({ where: { userId: user.id } });
    await processMessage(`CONFIRMAR ${decryptSensitiveValue<AssistantState>(pending.encryptedState!).confirmationCode}`);
    const created = await prisma.patient.findFirstOrThrow({ where: { userId: user.id, normalizedPhone: "11911112222" } }); assert.equal(created.whatsappConsent, false);
    await processMessage("3"); await processMessage("", true);
    assert.equal(await prisma.financeEntry.count({ where: { userId: user.id } }), 1);
    const audioDraft = await prisma.whatsAppAssistant.findUniqueOrThrow({ where: { userId: user.id } });
    const extractedAudio = decryptSensitiveValue<AssistantState>(audioDraft.encryptedState!);
    assert.equal(extractedAudio.fields.value, "750,00");
    await processMessage(`CONFIRMAR ${extractedAudio.confirmationCode}`);
    assert.equal(await prisma.financeEntry.count({ where: { userId: user.id, type: "despesa", valueCents: 75000 } }), 1);
    const paid = await prisma.financeEntry.update({ where: { id: entries[0].id }, data: { patientId: patient.id } });
    await generatePaymentReceipt(user.id, patient.id, paid.id);
    await assert.rejects(() => generatePaymentReceipt("other-owner", patient.id, paid.id));
    console.info("OK — PostgreSQL + Redis + BullMQ reais: vínculo, menu, áudio OGG convertido, transcrição/extração simuladas, confirmação, idempotência, paciente, receita, despesa e recibo.");
  } finally { clearInterval(timer); if (recovering) await recovering; await worker.close(); await disableAssistant(user.id); await connection.quit(); await closeAssistantQueue(); }

  const sessionToken = randomBytes(32).toString("base64url");
  await prisma.session.create({ data: { userId: user.id, tokenHash: sha256(sessionToken), expiresAt: new Date(Date.now() + 86400_000) } });
  await mkdir(".data", { recursive: true }); await mkdir("output/pdf", { recursive: true });
  const browserDocument = await saveGeneratedDocument(user.id, { ...draft, title: "Contrato para validação no navegador" });
  const browserRequest = await requestDocumentSignature(user.id, browserDocument.id);
  const browserToken = browserRequest.url.split("/").pop()!;
  await sendSigningCode(browserToken);
  const browserVerification = await verifySigningCode(browserToken, signingCode);
  await writeFile("output/pdf/contrato-assinado-validacao.pdf", bytes);
  await writeFile(".data/smoke-session.json", JSON.stringify({ userId: user.id, patientId: patient.id, documentId: second.id,
    signingPath: `/assinar/${browserToken}`,
    storageState: { cookies: [
      { name: process.env.SESSION_COOKIE_NAME || "clinica_session", value: sessionToken, domain: "127.0.0.1", path: "/", httpOnly: true, secure: false, sameSite: "Lax", expires: Math.floor(Date.now() / 1000) + 86400 },
      { name: signingCookieName(browserVerification.id), value: browserVerification.secret, domain: "127.0.0.1", path: "/", httpOnly: true, secure: false, sameSite: "Strict", expires: Math.floor(Date.now() / 1000) + 600 },
    ], origins: [] },
  }, null, 2), { mode: 0o600 });
  console.info("OK — PDF de validação e sessão local de teste criados em pastas ignoradas. Nenhuma credencial foi exibida e nenhum provedor real foi chamado.");
}
void main().catch((error) => { console.error("Smoke falhou:", error instanceof Error ? error.message : "erro desconhecido"); process.exitCode = 1; }).finally(async () => { globalThis.fetch = originalFetch; await prisma.$disconnect(); });
