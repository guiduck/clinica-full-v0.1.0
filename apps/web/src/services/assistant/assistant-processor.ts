import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DomainError, getDomainErrorMessage } from "@/lib/errors/domain-errors";
import { decryptSensitiveValue, encryptSensitiveValue } from "@/lib/security/encryption";
import { TwilioWhatsAppSender } from "@/services/notifications/whatsapp-sender";
import { createPatient } from "@/services/patients/patients";
import { createManualFinanceEntry } from "@/services/finance/finance-entries";
import { patientSchema } from "@/utils/validators/patient";
import { financeEntryCreateSchema } from "@/utils/validators/finance-entry";
import { ASSISTANT_JOB_TTL, ASSISTANT_MENU, ASSISTANT_STATE_TTL } from "@/constants/whatsapp-assistant";
import type { AssistantInbound, AssistantOutbound, AssistantState } from "@/types/whatsapp-assistant";
import { whatsAppAddressCandidates } from "@/utils/whatsapp/addresses";
import { parseAssistantDraft, normalizeAssistantCommand, summarizeAssistantDraft } from "./assistant-drafts";
import { extractAssistantFields, transcribeAssistantAudio } from "./assistant-ai";
import { convertAssistantAudio, downloadAssistantAudio } from "./assistant-audio";

async function reply(tx: Prisma.TransactionClient, assistantId: string, jobId: string, to: string, body: string) {
  await tx.assistantJob.upsert({ where: { dedupeKey: `reply-${jobId}` }, create: {
    assistantId, dedupeKey: `reply-${jobId}`, direction: "outbound", encryptedPayload: encryptSensitiveValue({ to, body }),
  }, update: {} });
}

export async function processAssistantJob(id: string) {
  const initial = await prisma.assistantJob.findUnique({ where: { id }, include: { assistant: true } });
  if (!initial || initial.status !== "pending" || initial.availableAt > new Date()) return;
  if (initial.direction === "outbound") return deliverAssistantReply(id);
  try {
    await prisma.$transaction(async (tx) => {
      const locks = await tx.$queryRaw<{ locked: boolean }[]>`SELECT pg_try_advisory_xact_lock(hashtext(${initial.assistantId})) AS locked`;
      if (!locks[0]?.locked) return;
      const job = await tx.assistantJob.findUniqueOrThrow({ where: { id }, include: { assistant: true } });
      if (job.status !== "pending") return;
      const assistant = job.assistant;
      if (!assistant.enabled || !assistant.phone || !assistant.verifiedAt) {
        await tx.assistantJob.update({ where: { id }, data: { status: "canceled", encryptedPayload: "" } }); return;
      }
      // Oldest pending inbound must finish first, even when a retry is delayed.
      const earlier = await tx.assistantJob.findFirst({ where: { assistantId: assistant.id, direction: "inbound", status: "pending", OR: [{ createdAt: { lt: job.createdAt } }, { createdAt: job.createdAt, id: { lt: job.id } }] } });
      if (earlier) return;
      const inbound = decryptSensitiveValue<AssistantInbound>(job.encryptedPayload);
      if (!whatsAppAddressCandidates(inbound.from).includes(assistant.phone) || Date.now() - new Date(inbound.receivedAt).getTime() > 24 * 60 * 60_000) {
        await tx.assistantJob.update({ where: { id }, data: { status: "expired", encryptedPayload: "" } }); return;
      }
      let state: AssistantState = { fields: {} };
      if (assistant.encryptedState && assistant.stateExpiresAt && assistant.stateExpiresAt > new Date()) state = decryptSensitiveValue<AssistantState>(assistant.encryptedState);
      let resultId: string | undefined;
      let response = "";
      const command = normalizeAssistantCommand(inbound.body);
      if (["MENU", "CANCELAR", "0"].includes(command)) {
        state = { fields: {} }; response = `Rascunho descartado. Nenhum dado desse rascunho foi salvo.\n\n${ASSISTANT_MENU}`;
      } else if (!state.operation) {
        const operations = { "1": "paciente", "2": "receita", "3": "despesa" } as const;
        const operation = operations[command as keyof typeof operations];
        if (!operation) response = ASSISTANT_MENU;
        else {
          state = { operation, fields: {} };
          response = operation === "paciente" ? "Envie nome e telefone do paciente com DDD. E-mail, CPF e nascimento são opcionais. Pode enviar texto ou um áudio de até 2 minutos. Os consentimentos de mensagens ficam desativados." : `Envie descrição, valor e data da ${operation}. Diga se já foi ${operation === "receita" ? "recebida" : "paga"} ou se está prevista. Você pode informar categoria e vencimento. Data: dd/mm/aaaa. Pode enviar texto ou áudio de até 2 minutos.`;
        }
      } else if (state.confirmationCode && command === `CONFIRMAR ${state.confirmationCode}` && !inbound.mediaUrl && !inbound.unsupportedMedia) {
        // The model never reaches this branch. Only exact typed confirmation of the current nonce does.
        const parsed = parseAssistantDraft(state.operation, state.fields);
        if (!parsed.success) { response = "O rascunho está incompleto. Reenvie os dados ou digite CANCELAR."; state.confirmationCode = undefined; }
        else {
          if (state.operation === "paciente") {
            const patient = patientSchema.parse({ name: state.fields.name, phone: state.fields.phone, email: state.fields.email, cpf: state.fields.cpf, birthDate: state.fields.birthDate, whatsappConsent: false, emailConsent: false });
            resultId = (await createPatient(assistant.userId, patient, tx)).id;
          } else {
            const finance = financeEntryCreateSchema.parse({ type: state.operation, description: state.fields.description, valueCents: state.fields.value, date: state.fields.date, dueDate: state.fields.dueDate || state.fields.date, category: state.fields.category || "Outros", status: state.fields.status || "previsto", recurrenceCount: 1 });
            resultId = (await createManualFinanceEntry(assistant.userId, finance, tx)).entry.id;
          }
          response = `Registro salvo após sua confirmação.\n\n${state.summary}\n\n${ASSISTANT_MENU}`;
          state = { fields: {} };
        }
      } else if (/^(CONFIRMAR|SIM|OK)\b/.test(command) && !inbound.mediaUrl) {
        response = state.confirmationCode ? `Para salvar este resumo, digite exatamente CONFIRMAR ${state.confirmationCode}. Para corrigir, envie os dados corretos; para descartar, CANCELAR.` : "Ainda não há um resumo pronto para confirmar. Envie os dados que faltam.";
      } else if (inbound.unsupportedMedia) {
        response = "Envie uma mensagem de texto ou um único arquivo de áudio. Imagens, documentos e múltiplos anexos não são processados por este assistente.";
      } else {
        try {
          let message = inbound.body;
          let transcription = "";
          if (inbound.mediaUrl) {
            transcription = await transcribeAssistantAudio(await convertAssistantAudio(await downloadAssistantAudio(inbound.mediaUrl)), { userId: assistant.userId, sourceRef: job.id });
            message = [inbound.body, transcription].filter(Boolean).join("\n");
          }
          state.fields = await extractAssistantFields(state.operation, message, state.fields, { userId: assistant.userId, sourceRef: job.id });
          state.confirmationCode = undefined; state.summary = undefined;
          const parsed = parseAssistantDraft(state.operation, state.fields);
          const transcriptPrefix = transcription ? `Entendi do áudio: “${transcription.slice(0, 450)}”\n\n` : "";
          if (!parsed.success) response = `${transcriptPrefix}Preciso revisar estes dados:\n${[...new Set(parsed.error.issues.map((issue) => issue.message))].join("\n")}\n\nEnvie os dados faltantes ou corrigidos. Nada foi salvo.`;
          else {
            state.confirmationCode = randomBytes(3).toString("hex").toUpperCase();
            state.summary = summarizeAssistantDraft(state.operation, state.fields);
            response = `${transcriptPrefix}Confira antes de salvar:\n\n${state.summary}\n\nDigite CONFIRMAR ${state.confirmationCode} para salvar.\nPara corrigir, envie os dados corretos. CANCELAR descarta. Este rascunho expira em 30 minutos.`;
          }
        } catch (error) {
          if (!(error instanceof DomainError)) throw error;
          response = getDomainErrorMessage(error);
          // A failed interpretation cannot leave a previous confirmation actionable.
          state.confirmationCode = undefined; state.summary = undefined;
        }
      }
      await tx.whatsAppAssistant.update({ where: { id: assistant.id }, data: {
        encryptedState: state.operation ? encryptSensitiveValue(state) : null,
        stateExpiresAt: state.operation ? new Date(Date.now() + ASSISTANT_STATE_TTL) : null,
      } });
      await tx.assistantJob.update({ where: { id }, data: { status: "done", attempts: { increment: 1 }, resultId, lastError: null } });
      await reply(tx, assistant.id, id, assistant.phone, response);
    }, { timeout: 150_000, maxWait: 10_000 });
  } catch (error) {
    if (error instanceof DomainError || (error && typeof error === "object" && "code" in error && error.code === "P2002")) {
      await prisma.$transaction(async (tx) => {
        const current = await tx.assistantJob.findUniqueOrThrow({ where: { id }, include: { assistant: true } });
        if (current.status !== "pending") return;
        await tx.assistantJob.update({ where: { id }, data: { status: "failed", attempts: { increment: 1 }, lastError: error instanceof DomainError ? error.code : "DUPLICATE" } });
        if (current.assistant.phone) await reply(tx, current.assistantId, id, current.assistant.phone, `${getDomainErrorMessage(error, "Já existe um cadastro com esses dados. Revise no aplicativo.")} Nenhum novo registro foi salvo.`);
      });
      return;
    }
    const attempts = initial.attempts + 1;
    await prisma.assistantJob.updateMany({ where: { id, status: "pending" }, data: {
      attempts: { increment: 1 }, status: attempts >= 5 ? "failed" : "pending", lastError: "PROCESSING_FAILURE",
      availableAt: new Date(Date.now() + 30_000 * 2 ** Math.min(attempts, 5)),
    } });
    throw new Error("Falha no processamento do assistente; consultar status do job.");
  }
}

async function deliverAssistantReply(id: string) {
  const job = await prisma.assistantJob.findUnique({ where: { id }, include: { assistant: true } });
  if (!job || job.status !== "pending") return;
  const assistant = job.assistant;
  if (!assistant.enabled || !assistant.phone || !assistant.lastInboundAt || Date.now() - assistant.lastInboundAt.getTime() >= 24 * 60 * 60_000) {
    await prisma.assistantJob.updateMany({ where: { id, status: "pending" }, data: { status: "expired", encryptedPayload: "" } }); return;
  }
  const earlier = await prisma.assistantJob.findFirst({ where: { assistantId: assistant.id, direction: "outbound", status: { in: ["pending", "sending"] }, createdAt: { lt: job.createdAt } } });
  if (earlier) return;
  const payload = decryptSensitiveValue<AssistantOutbound>(job.encryptedPayload);
  if (payload.to !== assistant.phone) { await prisma.assistantJob.update({ where: { id }, data: { status: "canceled", encryptedPayload: "" } }); return; }
  const claimed = await prisma.assistantJob.updateMany({ where: { id, status: "pending" }, data: { status: "sending", lockedAt: new Date(), attempts: { increment: 1 } } });
  if (!claimed.count) return;
  try {
    const result = await new TwilioWhatsAppSender().sendMessage(payload);
    if (!result.ok) {
      let status = "pending";
      if (job.attempts + 1 >= 5) status = "failed";
      if (result.uncertain) status = "uncertain";
      await prisma.assistantJob.update({ where: { id }, data: { status, lastError: result.uncertain ? "DELIVERY_UNCERTAIN" : "TWILIO_REJECTED", availableAt: new Date(Date.now() + 30_000 * 2 ** job.attempts) } }); return;
    }
    await prisma.assistantJob.update({ where: { id }, data: { status: "done", providerMessageId: result.providerMessageId, lastError: null } });
  } catch {
    // Network/commit ambiguity: do not resend automatically and risk duplicate prompts.
    await prisma.assistantJob.updateMany({ where: { id, status: "sending" }, data: { status: "uncertain", lastError: "DELIVERY_UNCERTAIN" } });
  }
}

export async function maintainAssistantJobs() {
  await prisma.whatsAppAssistant.updateMany({ where: { stateExpiresAt: { lte: new Date() } }, data: { encryptedState: null, stateExpiresAt: null } });
  await prisma.assistantJob.updateMany({ where: { status: "sending", lockedAt: { lt: new Date(Date.now() - 5 * 60_000) } }, data: { status: "uncertain", lastError: "DELIVERY_UNCERTAIN" } });
  await prisma.assistantJob.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - ASSISTANT_JOB_TTL) }, status: { notIn: ["pending", "sending"] } } });
}
