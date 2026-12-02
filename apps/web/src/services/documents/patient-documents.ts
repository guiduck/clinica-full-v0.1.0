import { PDFDocument } from "pdf-lib";
import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/errors/domain-errors";
import type { PatientDocumentView } from "@/types/documents";
import { documentDraftSchema, documentFileSchema, hasRasterSignature } from "@/utils/validators/patient-document";
import { createStorageKey, discardUncommittedObject, putPrivateObject, readPrivateObject } from "@/services/storage/r2-storage";
import { generateDocumentPdf } from "./document-pdf";
import { randomUUID } from "node:crypto";
import { decryptSensitiveValue, encryptSensitiveValue } from "@/lib/security/encryption";
import { sha256 } from "./document-integrity";

async function requireOwnedPatient(userId: string, patientId: string) {
  const patient = await prisma.patient.findFirst({ where: { id: patientId, userId }, select: { id: true } });
  if (!patient) throw new DomainError("NOT_FOUND", "Paciente não encontrado.");
}

export async function listPatientDocuments(userId: string, patientId: string): Promise<PatientDocumentView[]> {
  const documents = await prisma.patientDocument.findMany({
    where: { userId, patientId },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, title: true, contentType: true, sizeBytes: true, createdAt: true, version: true, rootId: true, encryptedSource: true, archivedAt: true, events: { where: { kind: "receipt_issued" }, select: { id: true }, take: 1 }, signatureRequest: { select: { signedAt: true, revokedAt: true, expiresAt: true } } },
  });
  return documents.map(({ encryptedSource, signatureRequest, archivedAt, events, ...document }) => ({
    ...document, createdAt: document.createdAt.toISOString(), editable: Boolean(encryptedSource) && events.length === 0, signable: Boolean(encryptedSource),
    archived: Boolean(archivedAt), signed: Boolean(signatureRequest?.signedAt),
    awaitingSignature: Boolean(signatureRequest && !signatureRequest.signedAt && !signatureRequest.revokedAt && signatureRequest.expiresAt > new Date()),
  }));
}

async function storeDocument(input: {
  userId: string; patientId: string; title: string; contentType: string;
  extension: "pdf" | "png"; bytes: Uint8Array;
  encryptedSource?: string; rootId?: string; version?: number;
  receipt?: boolean;
}) {
  const storageKey = createStorageKey({ ...input, kind: "documents" });
  await putPrivateObject({ key: storageKey, userId: input.userId, body: input.bytes, contentType: input.contentType });
  try {
    const document = await prisma.patientDocument.create({ data: {
      userId: input.userId, patientId: input.patientId, title: input.title,
      storageKey, contentType: input.contentType, sizeBytes: input.bytes.byteLength,
      encryptedSource: input.encryptedSource, rootId: input.rootId, version: input.version,
      sha256: sha256(input.bytes),
      events: { create: { kind: input.receipt ? "receipt_issued" : "created", actorId: input.userId } },
    } });
    return { id: document.id, patientId: input.patientId };
  } catch (error) {
    await discardUncommittedObject(storageKey, input.userId).catch(() => undefined);
    throw error;
  }
}

export async function saveGeneratedDocument(userId: string, raw: unknown, options?: { receipt: boolean }) {
  const parsed = documentDraftSchema.safeParse(raw);
  if (!parsed.success) throw new DomainError("VALIDATION", parsed.error.issues[0]?.message ?? "Revise o documento.");
  const input = parsed.data;
  await requireOwnedPatient(userId, input.patientId);
  let rootId = randomUUID() as string;
  let version = 1;
  if (input.previousDocumentId) {
    const previous = await prisma.patientDocument.findFirst({ where: { id: input.previousDocumentId, userId, patientId: input.patientId }, include: { events: { where: { kind: "receipt_issued" } } } });
    if (!previous?.encryptedSource) throw new DomainError("NOT_FOUND", "Documento editável não encontrado.");
    if (previous.events.length) throw new DomainError("VALIDATION", "Recibos preservam os dados do pagamento. Corrija o lançamento e gere um novo recibo.");
    rootId = previous.rootId ?? previous.id;
    const latest = await prisma.patientDocument.findFirst({ where: { rootId, userId }, orderBy: { version: "desc" } });
    if (latest && latest.id !== previous.id) throw new DomainError("VALIDATION", "Existe uma versão mais recente. Abra a última versão antes de editar.");
    version = (latest?.version ?? previous.version) + 1;
  }
  const encryptedSource = encryptSensitiveValue({ title: input.title, content: input.content });
  const [professional, watermark] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, council: true } }),
    prisma.userWatermark.findUnique({ where: { userId } }),
  ]);
  const bytes = await generateDocumentPdf({
    title: input.title, content: input.content, professionalName: professional.name, council: professional.council,
    watermark: watermark ? await readPrivateObject(watermark.storageKey, userId) : undefined,
  });
  return storeDocument({ userId, patientId: input.patientId, title: input.title, contentType: "application/pdf", extension: "pdf", bytes, encryptedSource, rootId, version, receipt: options?.receipt });
}

export async function getEditableDocument(userId: string, documentId: string) {
  const document = await prisma.patientDocument.findFirst({ where: { id: documentId, userId }, include: { events: { where: { kind: "receipt_issued" } } } });
  if (!document?.encryptedSource) throw new DomainError("NOT_FOUND", "Este arquivo não possui texto editável. Crie um documento a partir de um modelo.");
  if (document.events.length) throw new DomainError("VALIDATION", "Recibos preservam os dados do pagamento. Corrija o lançamento e gere um novo recibo.");
  return { ...decryptSensitiveValue<{ title: string; content: string }>(document.encryptedSource), patientId: document.patientId, previousDocumentId: document.id };
}

export async function archiveDocument(userId: string, documentId: string) {
  const document = await prisma.patientDocument.findFirst({ where: { id: documentId, userId } });
  if (!document) throw new DomainError("NOT_FOUND", "Documento não encontrado.");
  await prisma.patientDocument.update({ where: { id: document.id }, data: {
    archivedAt: new Date(), events: { create: { kind: "archived", actorId: userId } },
  } });
  return document.patientId;
}

export async function uploadPatientDocument(userId: string, patientId: string, file: File) {
  await requireOwnedPatient(userId, patientId);
  const parsed = documentFileSchema.safeParse({ size: file.size, type: file.type });
  if (!parsed.success) throw new DomainError("VALIDATION", parsed.error.issues[0]?.message ?? "Arquivo inválido.");
  const source = Buffer.from(await file.arrayBuffer());
  let bytes: Uint8Array = source;
  let contentType = "application/pdf";
  let extension: "pdf" | "png" = "pdf";
  try {
    if (file.type === "application/pdf") {
      if (source.subarray(0, 5).toString() !== "%PDF-") throw new Error("Invalid PDF");
      const pdf = await PDFDocument.load(source);
      if (pdf.getPageCount() > 100) throw new Error("Too many pages");
    } else {
      if (!hasRasterSignature(source, file.type)) throw new Error("Invalid image signature");
      const { default: sharp } = await import("sharp");
      bytes = await sharp(source, { limitInputPixels: 16_000_000 }).rotate().png().toBuffer();
      contentType = "image/png";
      extension = "png";
    }
  } catch {
    throw new DomainError("VALIDATION", "O arquivo é inválido, protegido por senha ou excede 100 páginas/16 megapixels.");
  }
  if (bytes.byteLength > 10 * 1024 * 1024) throw new DomainError("VALIDATION", "O arquivo processado excede 10 MB.");
  return storeDocument({ userId, patientId, title: file.name.slice(0, 160), contentType, extension, bytes });
}
