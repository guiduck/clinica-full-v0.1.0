import { z } from "zod";

export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
export const WATERMARK_MAX_BYTES = 2 * 1024 * 1024;
export const documentDraftSchema = z.object({
  patientId: z.string().min(1),
  title: z.string().trim().min(1, "Informe o título.").max(160),
  content: z.string().trim().min(1, "Escreva o conteúdo.").max(50_000, "Use até 50.000 caracteres."),
  previousDocumentId: z.string().min(1).optional(),
});

export const documentSignatureSchema = z.object({
  signerName: z.string().trim().min(2).max(160),
  accepted: z.literal(true, { errorMap: () => ({ message: "Confirme o aceite para assinar." }) }),
  signature: z.string().startsWith("data:image/png;base64,").max(350_000),
});

export const documentFileSchema = z.object({
  size: z.number().int().positive().max(DOCUMENT_MAX_BYTES, "O arquivo deve ter até 10 MB."),
  type: z.enum(["application/pdf", "image/png", "image/jpeg"], {
    errorMap: () => ({ message: "Escolha um PDF, PNG ou JPG." }),
  }),
});

export const watermarkFileSchema = z.object({
  size: z.number().int().positive().max(WATERMARK_MAX_BYTES, "A imagem deve ter até 2 MB."),
  type: z.enum(["image/png", "image/jpeg"]),
});

export function hasRasterSignature(bytes: Uint8Array, mimeType: string) {
  if (mimeType === "image/png") {
    const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
    return pngSignature.every((value, index) => bytes[index] === value);
  }
  if (mimeType === "image/jpeg") return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  return false;
}
