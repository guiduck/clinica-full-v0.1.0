"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/require-user";
import { getDomainErrorMessage } from "@/lib/errors/domain-errors";
import { archiveDocument, getEditableDocument, saveGeneratedDocument, uploadPatientDocument } from "@/services/documents/patient-documents";
import { requestDocumentSignature, revokeDocumentSignature } from "@/services/documents/document-signatures";
import { saveWatermark } from "@/services/storage/watermark";
import { generatePaymentReceipt, listReceiptPayments } from "@/services/documents/document-receipts";

export async function savePatientDocumentAction(input: unknown) {
  const user = await requireUser();
  try {
    const document = await saveGeneratedDocument(user.id, input);
    revalidatePath(`/pacientes/${document.patientId}`);
    return { ok: true as const, documentId: document.id, message: "PDF salvo com sucesso." };
  } catch (error) {
    return { ok: false as const, message: getDomainErrorMessage(error, "Não foi possível salvar o PDF.") };
  }
}

export async function uploadPatientDocumentAction(form: FormData) {
  const user = await requireUser();
  const patientId = form.get("patientId");
  const file = form.get("file");
  if (typeof patientId !== "string" || !(file instanceof File)) return { ok: false as const, message: "Selecione um arquivo e um paciente." };
  try {
    await uploadPatientDocument(user.id, patientId, file);
    revalidatePath(`/pacientes/${patientId}`);
    return { ok: true as const, message: "Arquivo salvo com sucesso." };
  } catch (error) {
    return { ok: false as const, message: getDomainErrorMessage(error, "Não foi possível enviar o arquivo.") };
  }
}

export async function uploadWatermarkAction(form: FormData) {
  const user = await requireUser();
  const file = form.get("file");
  if (!(file instanceof File)) return { ok: false as const, message: "Selecione uma imagem." };
  try {
    const watermark = await saveWatermark(user.id, file);
    revalidatePath("/configuracoes");
    return { ok: true as const, updatedAt: watermark.updatedAt.toISOString(), message: "Marca d’água salva. Ela será usada nos próximos PDFs." };
  } catch (error) {
    return { ok: false as const, message: getDomainErrorMessage(error, "Não foi possível salvar a marca d’água.") };
  }
}

export async function openPatientDocumentAction(documentId: string) {
  const user = await requireUser();
  try { return { ok: true as const, document: await getEditableDocument(user.id, documentId) }; }
  catch (error) { return { ok: false as const, message: getDomainErrorMessage(error) }; }
}

export async function requestSignatureAction(documentId: string) {
  const user = await requireUser();
  try {
    const request = await requestDocumentSignature(user.id, documentId);
    revalidatePath(`/pacientes/${request.patientId}`);
    return { ok: true as const, url: request.url, message: "Link criado. Compartilhe apenas com o paciente. A assinatura exige código enviado ao e-mail cadastrado." };
  } catch (error) { return { ok: false as const, message: getDomainErrorMessage(error) }; }
}

export async function revokeSignatureAction(documentId: string) {
  const user = await requireUser();
  try {
    const patientId = await revokeDocumentSignature(user.id, documentId);
    revalidatePath(`/pacientes/${patientId}`);
    return { ok: true as const, message: "Link de assinatura revogado." };
  } catch (error) { return { ok: false as const, message: getDomainErrorMessage(error) }; }
}

export async function archiveDocumentAction(documentId: string) {
  const user = await requireUser();
  try {
    const patientId = await archiveDocument(user.id, documentId);
    revalidatePath(`/pacientes/${patientId}`);
    return { ok: true as const, message: "Documento arquivado. O histórico foi preservado." };
  } catch (error) { return { ok: false as const, message: getDomainErrorMessage(error) }; }
}

export async function receiptPaymentsAction(patientId: string) {
  const user = await requireUser();
  const payments = await listReceiptPayments(user.id, patientId);
  return payments.map((payment) => ({ ...payment, effectiveAt: payment.effectiveAt?.toISOString() ?? null }));
}

export async function generateReceiptAction(patientId: string, entryId: string) {
  const user = await requireUser();
  try {
    const document = await generatePaymentReceipt(user.id, patientId, entryId);
    revalidatePath(`/pacientes/${patientId}`);
    return { ok: true as const, documentId: document.id, message: "Recibo gerado a partir do pagamento efetivado." };
  } catch (error) { return { ok: false as const, message: getDomainErrorMessage(error) }; }
}
