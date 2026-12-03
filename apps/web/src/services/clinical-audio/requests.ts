import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/errors/domain-errors";
import { decryptSensitiveValue } from "@/lib/security/encryption";
import { requireClinicalConsent, requireClinicalPatient } from "@/services/clinical-ai/consent";
import { createStorageKey, isDocumentStorageConfigured, putPrivateObject } from "@/services/storage/r2-storage";
import { getRedisUrl } from "@/services/messages/message-queue";
import { clinicalAudioRequestSchema } from "@/utils/validators/clinical-audio";
import { encryptClinicalAudio } from "./audio-envelope";
import { cleanupClinicalAudioObject } from "./audio-storage";

export async function requestClinicalAudio(userId: string, patientId: string, input: unknown) {
  const parsed = clinicalAudioRequestSchema.safeParse(input);
  if (!parsed.success) throw new DomainError("VALIDATION", parsed.error.issues[0]?.message ?? "Confira o áudio e a confirmação.");
  const consent = await requireClinicalConsent(userId, patientId, "ai");
  const { appointmentId, file } = parsed.data;
  const appointment = await prisma.appointment.findFirst({ where: { id: appointmentId, patientId, userId }, select: { id: true, status: true } });
  if (!appointment || ["cancelada", "recusada", "falta"].includes(appointment.status)) throw new DomainError("VALIDATION", "Escolha uma sessão válida deste paciente para o áudio.");
  if (!process.env.OPENAI_API_KEY?.trim()) throw new DomainError("CONFIGURATION", "A transcrição por IA ainda não foi configurada. Importe o texto da sessão.");
  if (!getRedisUrl() || !isDocumentStorageConfigured()) throw new DomainError("CONFIGURATION", "As filas ou o armazenamento privado de áudio ainda não estão disponíveis.");
  const active = await prisma.clinicalAudioJob.findFirst({ where: { userId, patientId, appointmentId, status: { in: ["uploading", "queued", "processing"] } }, select: { id: true } });
  if (active) throw new DomainError("DUPLICATE", "Já existe um áudio em processamento para esta sessão. Aguarde ou cancele o pedido anterior.");
  const source = new Uint8Array(await file.arrayBuffer());
  if (source.byteLength !== file.size) throw new DomainError("VALIDATION", "O arquivo de áudio mudou durante o envio. Selecione-o novamente.");
  const storageKey = createStorageKey({ userId, patientId, kind: "audio", extension: "bin" });
  const encrypted = encryptClinicalAudio(source, storageKey);
  const job = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`clinical-ai:${patientId}`}))::text`;
    const currentConsent = await requireClinicalConsent(userId, patientId, "ai", tx);
    if (currentConsent.updatedAt.getTime() !== consent.updatedAt.getTime()) throw new DomainError("VALIDATION", "As autorizações mudaram durante o envio. Confira e confirme o áudio novamente.");
    const pending = await tx.clinicalAudioJob.findFirst({ where: { userId, patientId, appointmentId, status: { in: ["uploading", "queued", "processing"] } }, select: { id: true } });
    if (pending) throw new DomainError("DUPLICATE", "Já existe um áudio em processamento para esta sessão. Aguarde ou cancele o pedido anterior.");
    return tx.clinicalAudioJob.create({ data: { userId, patientId, appointmentId, status: "uploading", storageKey, contentType: file.type || "application/octet-stream", sizeBytes: source.byteLength, consentUpdatedAt: currentConsent.updatedAt }, select: { id: true, userId: true, storageKey: true } });
  });
  try {
    await putPrivateObject({ key: storageKey, userId, body: encrypted, contentType: "application/octet-stream" });
    const afterUpload = await requireClinicalConsent(userId, patientId, "ai");
    if (afterUpload.updatedAt.getTime() !== consent.updatedAt.getTime()) throw new DomainError("VALIDATION", "As autorizações mudaram durante o envio. Confira e confirme o áudio novamente.");
    const accepted = await prisma.clinicalAudioJob.updateMany({ where: { id: job.id, userId, status: "uploading" }, data: { status: "queued" } });
    if (accepted.count !== 1) throw new DomainError("VALIDATION", "O envio foi cancelado. Nenhuma transcrição foi iniciada.");
    // PostgreSQL is the durable inbox. The worker recovers its ID into Redis.
    return { jobId: job.id };
  } catch (error) {
    await prisma.clinicalAudioJob.updateMany({ where: { id: job.id, userId, status: { in: ["uploading", "queued"] } }, data: { status: "failed", errorCode: "UPLOAD_FAILED", completedAt: new Date() } }).catch(() => undefined);
    await cleanupClinicalAudioObject(job).catch(() => undefined);
    throw error;
  }
}
export async function getClinicalAudioResult(userId: string, patientId: string, jobId: string) {
  const consent = await requireClinicalConsent(userId, patientId, "ai");
  const job = await prisma.clinicalAudioJob.findFirst({ where: { id: jobId, userId, patientId }, select: { status: true, appointmentId: true, encryptedResult: true, consentUpdatedAt: true, storageKey: true } });
  if (!job) throw new DomainError("NOT_FOUND", "Pedido de transcrição não encontrado.");
  if (job.status !== "draft" || !job.encryptedResult) throw new DomainError("VALIDATION", "A transcrição ainda não está pronta ou foi cancelada. Atualize o status do pedido.");
  if (!job.consentUpdatedAt || job.consentUpdatedAt.getTime() !== consent.updatedAt.getTime()) {
    await prisma.clinicalAudioJob.updateMany({ where: { id: jobId, userId, patientId, status: "draft" }, data: { status: "canceled", encryptedResult: null, errorCode: "CONSENT_CHANGED", completedAt: new Date() } });
    await cleanupClinicalAudioObject({ id: jobId, userId, storageKey: job.storageKey }).catch(() => undefined);
    throw new DomainError("VALIDATION", "A autorização deste pedido mudou. O rascunho antigo não será usado; confirme um novo envio se desejar transcrever novamente.");
  }
  return { appointmentId: job.appointmentId, text: decryptSensitiveValue<{ text: string }>(job.encryptedResult).text };
}
export async function cancelClinicalAudio(userId: string, patientId: string, jobId: string) {
  const job = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`clinical-ai:${patientId}`}))::text`;
    await requireClinicalPatient(userId, patientId, tx);
    const current = await tx.clinicalAudioJob.findFirst({ where: { id: jobId, userId, patientId }, select: { id: true, userId: true, status: true, storageKey: true } });
    if (!current) throw new DomainError("NOT_FOUND", "Pedido de transcrição não encontrado.");
    if (current.status === "consumed") return current;
    await tx.clinicalAudioJob.updateMany({ where: { id: jobId, userId, patientId, status: { not: "consumed" } }, data: { status: "canceled", encryptedResult: null, errorCode: "USER_CANCELED", completedAt: new Date() } });
    return current;
  });
  await cleanupClinicalAudioObject(job).catch(() => undefined);
  return { wasConsumed: job.status === "consumed" };
}
