import { randomBytes, randomInt } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/errors/domain-errors";
import { decryptSensitiveValue, encryptSensitiveValue } from "@/lib/security/encryption";
import { sendTransactionalEmail } from "@/services/email/email-sender";
import { getPublicAppUrl, isEmailConfigured } from "@/services/email/email-config";
import { createStorageKey, discardUncommittedObject, putPrivateObject, readPrivateObject } from "@/services/storage/r2-storage";
import { documentSignatureSchema } from "@/utils/validators/patient-document";
import { LEGAL_VERSION, SIGNATURE_CONSENT } from "@/constants/legal";
import { secureHashMatches, sha256 } from "./document-integrity";
import { appendSignaturePdf, type SignatureEvidence } from "./signed-pdf";

const unavailable = () => new DomainError("INVALID_TOKEN", "Link inválido, revogado ou expirado. Solicite um novo ao profissional.");
export const signingCookieName = (id: string) => `document-signing-${id}`;

export async function requestDocumentSignature(userId: string, documentId: string) {
  if (!isEmailConfigured()) throw new DomainError("CONFIGURATION", "Configure o envio de e-mail para autenticar o paciente antes de solicitar a assinatura.");
  const document = await prisma.patientDocument.findFirst({
    where: { id: documentId, userId, contentType: "application/pdf", archivedAt: null },
    include: { patient: { select: { name: true, email: true, birthDate: true } }, signatureRequest: true },
  });
  if (!document?.sha256) throw new DomainError("NOT_FOUND", "Documento não encontrado ou sem verificação de integridade. Gere uma nova versão.");
  if (!document.encryptedSource) throw new DomainError("VALIDATION", "A assinatura simples está disponível para documentos gerados no aplicativo. Arquivos enviados são preservados sem modificação, inclusive para não invalidar certificados externos.");
  if (!document.patient.email) throw new DomainError("VALIDATION", "Cadastre o e-mail do paciente para verificar a identidade na assinatura.");
  if (document.encryptedSource) {
    const source = decryptSensitiveValue<{ content: string }>(document.encryptedSource);
    if (/\[[A-ZÀ-Ú][A-ZÀ-Ú0-9\s/()_.-]{2,}\]/.test(source.content)) throw new DomainError("VALIDATION", "Revise os campos entre colchetes da minuta e salve uma nova versão antes de solicitar assinatura.");
  }
  if (!document.patient.birthDate) throw new DomainError("VALIDATION", "Cadastre o nascimento do paciente para confirmar que este fluxo é adequado a um adulto.");
  const adultBefore = new Date(); adultBefore.setFullYear(adultBefore.getFullYear() - 18);
  if (document.patient.birthDate && document.patient.birthDate > adultBefore) throw new DomainError("VALIDATION", "Este fluxo é para pacientes adultos. A assinatura de responsável legal precisa de identificação e vínculo próprios.");
  if (document.signatureRequest?.signedAt) throw new DomainError("VALIDATION", "Esta versão já foi assinada. Crie uma nova versão para outro aceite.");
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60_000);
  await prisma.$transaction(async (tx) => {
    // Serialize request rotation with signing; a signed request can never be replaced.
    await tx.$queryRaw`SELECT "id" FROM "PatientDocument" WHERE "id" = ${document.id} FOR UPDATE`;
    const current = await tx.documentSignatureRequest.findUnique({ where: { documentId } });
    if (current?.signedAt) throw new DomainError("VALIDATION", "Esta versão já foi assinada.");
    if (current) await tx.documentSignatureRequest.delete({ where: { id: current.id } });
    await tx.documentSignatureRequest.create({ data: {
      documentId, tokenHash: sha256(token), signerName: document.patient.name,
      signerEmail: document.patient.email!, expiresAt,
    } });
    await tx.documentEvent.create({ data: { documentId, actorId: userId, kind: "signature_requested" } });
  });
  return { url: `${getPublicAppUrl()}/assinar/${token}`, patientId: document.patientId, expiresAt: expiresAt.toISOString() };
}

export async function getSigningRequest(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw unavailable();
  const record = await prisma.documentSignatureRequest.findUnique({ where: { tokenHash: sha256(token) }, include: { document: true } });
  if (!record || record.revokedAt || record.expiresAt <= new Date()) throw unavailable();
  return record;
}

export async function sendSigningCode(token: string) {
  const request = await getSigningRequest(token);
  if (request.signedAt) throw new DomainError("VALIDATION", "Documento já assinado.");
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  const now = new Date();
  const reserved = await prisma.documentSignatureRequest.updateMany({
    where: { id: request.id, signedAt: null, revokedAt: null, codeSendCount: { lt: 5 }, OR: [{ codeSentAt: null }, { codeSentAt: { lt: new Date(Date.now() - 60_000) } }] },
    data: { codeHash: sha256(`${request.id}:${code}`), codeExpiresAt: new Date(Date.now() + 10 * 60_000), codeSentAt: now, codeSendCount: { increment: 1 }, codeAttempts: 0 },
  });
  if (!reserved.count) throw new DomainError("VALIDATION", "Aguarde 1 minuto entre envios. O limite é de 5 códigos por link.");
  await sendTransactionalEmail({
    to: request.signerEmail, subject: "Confirme sua identidade para assinar — Clínica Full",
    text: `Seu código para assinatura é ${code}. Válido por 10 minutos. Não compartilhe este código. Se você não solicitou a assinatura, ignore esta mensagem.`,
    html: `<p>Seu código para assinatura é <strong>${code}</strong>.</p><p>Válido por 10 minutos. Não compartilhe este código. Se você não solicitou a assinatura, ignore esta mensagem.</p>`,
  });
}

export async function verifySigningCode(token: string, code: string) {
  const request = await getSigningRequest(token);
  if (!/^\d{6}$/.test(code)) throw new DomainError("VALIDATION", "Informe os 6 dígitos do código.");
  const claim = await prisma.documentSignatureRequest.updateMany({ where: {
    id: request.id, signedAt: null, revokedAt: null, codeAttempts: { lt: 5 }, codeExpiresAt: { gt: new Date() }, codeHash: { not: null },
  }, data: { codeAttempts: { increment: 1 } } });
  if (!claim.count || !request.codeHash || !secureHashMatches(`${request.id}:${code}`, request.codeHash)) throw new DomainError("INVALID_TOKEN", "Código inválido ou expirado. Há um limite de 5 tentativas.");
  const secret = randomBytes(32).toString("base64url");
  const consumed = await prisma.documentSignatureRequest.updateMany({ where: { id: request.id, codeHash: request.codeHash, revokedAt: null, signedAt: null }, data: {
    verificationHash: sha256(secret), verifiedAt: new Date(), codeHash: null, codeExpiresAt: null,
  } });
  if (!consumed.count) throw unavailable();
  return { id: request.id, secret };
}

export function requireVerifiedSigning(request: Awaited<ReturnType<typeof getSigningRequest>>, secret?: string) {
  if (!secret || !request.verificationHash || !request.verifiedAt || Date.now() - request.verifiedAt.getTime() > 10 * 60_000 || !secureHashMatches(secret, request.verificationHash)) {
    throw new DomainError("UNAUTHENTICATED", "Confirme o código enviado ao seu e-mail para abrir e assinar o documento.");
  }
}

export async function signDocument(token: string, secret: string | undefined, raw: unknown, connection: { ip: string | null; userAgent: string }) {
  const input = documentSignatureSchema.parse(raw);
  const request = await getSigningRequest(token);
  requireVerifiedSigning(request, secret);
  if (request.signedAt) return { alreadySigned: true };
  if (input.signerName.normalize("NFC").toLocaleLowerCase("pt-BR") !== request.signerName.normalize("NFC").toLocaleLowerCase("pt-BR")) throw new DomainError("VALIDATION", "O nome deve corresponder ao paciente identificado no documento.");
  const original = await readPrivateObject(request.document.storageKey, request.document.userId);
  if (sha256(original) !== request.document.sha256) throw new DomainError("VALIDATION", "A integridade do documento não confere. Solicite uma nova versão ao profissional.");
  const signatureBytes = Buffer.from(input.signature.split(",")[1], "base64");
  let signature: Buffer;
  try {
    const { default: sharp } = await import("sharp");
    const image = sharp(signatureBytes, { limitInputPixels: 1_000_000 });
    const metadata = await image.metadata();
    if (metadata.format !== "png" || !metadata.width || !metadata.height || metadata.width < 100 || metadata.height < 30) throw new Error("Invalid signature");
    const stats = await image.clone().flatten({ background: "white" }).stats();
    if (stats.channels.every((channel) => channel.stdev < 2)) throw new Error("Blank signature");
    signature = await image.resize({ width: 900, height: 300, fit: "inside", withoutEnlargement: true }).png().toBuffer();
  } catch { throw new DomainError("VALIDATION", "Desenhe uma assinatura legível antes de continuar."); }
  const evidence: SignatureEvidence = {
    requestId: request.id, documentId: request.documentId, version: request.document.version,
    signerName: request.signerName, signerEmail: request.signerEmail, signedAt: new Date().toISOString(),
    ip: connection.ip, userAgent: connection.userAgent.slice(0, 500), originalSha256: sha256(original),
    consent: SIGNATURE_CONSENT, consentVersion: LEGAL_VERSION, verification: "email_otp",
  };
  const signedBytes = await appendSignaturePdf(original, signature, evidence);
  const key = createStorageKey({ userId: request.document.userId, patientId: request.document.patientId, kind: "documents", extension: "pdf" });
  await putPrivateObject({ key, userId: request.document.userId, body: signedBytes, contentType: "application/pdf" });
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "PatientDocument" WHERE "id" = ${request.documentId} FOR UPDATE`;
      const result = await tx.documentSignatureRequest.updateMany({ where: {
        id: request.id, signedAt: null, revokedAt: null, expiresAt: { gt: new Date() }, verificationHash: request.verificationHash,
      }, data: {
        signedAt: new Date(evidence.signedAt), signedStorageKey: key, signedSha256: sha256(signedBytes),
        encryptedEvidence: encryptSensitiveValue({ ...evidence, signature: signature.toString("base64"), signedSha256: sha256(signedBytes) }),
      } });
      if (!result.count) throw new DomainError("VALIDATION", "A solicitação foi encerrada ou já foi assinada. Atualize a página.");
      await tx.documentEvent.create({ data: { documentId: request.documentId, actorId: request.id, kind: "signed_email_otp" } });
      await tx.appNotification.upsert({ where: { dedupeKey: `document-signed:${request.id}` }, create: {
        userId: request.document.userId, patientId: request.document.patientId, type: "document",
        title: "Documento assinado", description: "O paciente concluiu a assinatura eletrônica.",
        href: `/pacientes/${request.document.patientId}?tab=documentos`, dedupeKey: `document-signed:${request.id}`,
      }, update: {} });
    });
  } catch (error) {
    await discardUncommittedObject(key, request.document.userId).catch(() => undefined);
    throw error;
  }
  return { alreadySigned: false };
}

export async function revokeDocumentSignature(userId: string, documentId: string) {
  const document = await prisma.patientDocument.findFirst({ where: { id: documentId, userId } });
  if (!document) throw new DomainError("NOT_FOUND", "Documento não encontrado.");
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "PatientDocument" WHERE "id" = ${documentId} FOR UPDATE`;
    const revoked = await tx.documentSignatureRequest.updateMany({ where: { documentId, signedAt: null, revokedAt: null }, data: { revokedAt: new Date(), verificationHash: null } });
    if (revoked.count) await tx.documentEvent.create({ data: { documentId, actorId: userId, kind: "signature_revoked" } });
  });
  return document.patientId;
}
