import { z } from "zod";
import type { ClinicalAudioJob } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/errors/domain-errors";
import { encryptSensitiveValue } from "@/lib/security/encryption";
import { CLINICAL_TRANSCRIPT_MAX } from "@/constants/clinical-ai";
import { requireClinicalConsent } from "@/services/clinical-ai/consent";
import { trackedOpenAiRequest } from "@/services/ai/tracked-openai-request";
import { readPrivateObject } from "@/services/storage/r2-storage";
import { decryptClinicalAudio } from "./audio-envelope";
import { normalizeClinicalAudio } from "./audio-media";
import { cleanupClinicalAudioObject } from "./audio-storage";

const transcriptResponse = z.object({ text: z.string().trim().min(1).max(CLINICAL_TRANSCRIPT_MAX) });
async function assertStillAuthorized(job: { id: string; userId: string; patientId: string; appointmentId: string; consentUpdatedAt: Date | null }) {
  const consent = await requireClinicalConsent(job.userId, job.patientId, "ai");
  if (!job.consentUpdatedAt || consent.updatedAt.getTime() !== job.consentUpdatedAt.getTime()) throw new DomainError("VALIDATION", "A autorização do pedido mudou. Confirme um novo envio se desejar transcrever o áudio.");
  const current = await prisma.clinicalAudioJob.findFirst({ where: { id: job.id, userId: job.userId, patientId: job.patientId, status: "processing" }, select: { id: true } });
  if (!current) throw new DomainError("VALIDATION", "O pedido de transcrição foi cancelado.");
  const appointment = await prisma.appointment.findFirst({ where: { id: job.appointmentId, userId: job.userId, patientId: job.patientId, status: { notIn: ["cancelada", "recusada", "falta"] } }, select: { id: true } });
  if (!appointment) throw new DomainError("VALIDATION", "A sessão vinculada não está mais disponível para este pedido.");
}
export async function processClinicalAudioJob(id: string) {
  let initial: ClinicalAudioJob;
  try {
    const found = await prisma.clinicalAudioJob.findUnique({ where: { id } });
    if (!found || found.status !== "queued") return;
    const claimed = await prisma.clinicalAudioJob.updateMany({ where: { id, status: "queued" }, data: { status: "processing", startedAt: new Date(), errorCode: null } });
    if (claimed.count !== 1) return;
    initial = found;
  } catch {
    // BullMQ persists thrown messages in Redis; never pass a raw database error.
    throw new Error("CLINICAL_AUDIO_DATABASE_UNAVAILABLE");
  }
  let providerStarted = false;
  try {
    await assertStillAuthorized(initial);
    if (!initial.storageKey) throw new DomainError("VALIDATION", "O arquivo temporário de áudio não está disponível.");
    const encrypted = await readPrivateObject(initial.storageKey, initial.userId);
    const audio = await normalizeClinicalAudio(decryptClinicalAudio(encrypted, initial.storageKey));
    await prisma.clinicalAudioJob.updateMany({ where: { id, status: "processing" }, data: { audioSeconds: audio.seconds } });
    await assertStillAuthorized(initial);
    const key = process.env.OPENAI_API_KEY?.trim();
    if (!key) throw new DomainError("CONFIGURATION", "A transcrição por IA ainda não foi configurada.");
    const form = new FormData();
    form.set("model", process.env.OPENAI_TRANSCRIPTION_MODEL?.trim() || "gpt-transcribe");
    form.set("file", new Blob([Buffer.from(audio.bytes)], { type: "audio/mpeg" }), "session.mp3");
    form.set("response_format", "json"); form.set("chunking_strategy", "auto");
    const { response, payload } = await trackedOpenAiRequest({
      source: "clinical_audio", operation: "transcription", model: process.env.OPENAI_TRANSCRIPTION_MODEL?.trim() || "gpt-transcribe",
      context: { userId: initial.userId, sourceRef: initial.id }, audioSecondsEstimate: audio.seconds,
      request: async () => {
        await assertStillAuthorized(initial);
        providerStarted = true;
        return fetch("https://api.openai.com/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form, signal: AbortSignal.timeout(240_000) });
      },
    });
    if (!response.ok) throw new DomainError("PROVIDER_FAILURE", "O provedor não concluiu a transcrição. O pedido não será reenviado automaticamente.");
    const result = transcriptResponse.safeParse(payload);
    if (!result.success) throw new DomainError("VALIDATION", "A transcrição retornou vazia, inválida ou maior que o limite permitido. Nenhum texto foi salvo no atendimento.");
    await assertStillAuthorized(initial);
    await prisma.clinicalAudioJob.updateMany({ where: { id, userId: initial.userId, patientId: initial.patientId, status: "processing" }, data: { status: "draft", encryptedResult: encryptSensitiveValue({ text: result.data.text }), completedAt: new Date(), errorCode: null } });
  } catch (error) {
    let errorCode = providerStarted ? "RESULT_UNKNOWN" : "AUDIO_PROCESSING_FAILED";
    if (error instanceof DomainError && error.code === "CONFIGURATION") errorCode = "AUDIO_CONFIGURATION";
    if (error instanceof DomainError && error.code === "PROVIDER_FAILURE") errorCode = "AUDIO_PROVIDER_FAILURE";
    if (error instanceof DomainError && error.code === "VALIDATION") errorCode = "AUDIO_VALIDATION";
    await prisma.clinicalAudioJob.updateMany({ where: { id, status: "processing" }, data: { status: "failed", completedAt: new Date(), encryptedResult: null, errorCode } }).catch(() => undefined);
  } finally {
    await cleanupClinicalAudioObject(initial).catch(() => undefined);
  }
}
