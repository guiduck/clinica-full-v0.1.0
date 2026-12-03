import { z } from "zod";

export const CLINICAL_AUDIO_MAX_BYTES = 25 * 1024 * 1024;
export const CLINICAL_AUDIO_MAX_SECONDS = 90 * 60;
export const CLINICAL_AUDIO_STALE_MS = 15 * 60_000;
export const CLINICAL_AUDIO_TYPES = ["audio/mpeg", "audio/mp3", "audio/mp4", "audio/x-m4a", "audio/m4a", "audio/wav", "audio/x-wav", "audio/ogg", "application/ogg", "audio/webm", "video/webm", "audio/flac", "audio/x-flac"] as const;

export type ClinicalAudioFile = { size: number; type: string; name: string; arrayBuffer: () => Promise<ArrayBuffer> };
function audioFile(value: unknown): value is ClinicalAudioFile {
  if (!value || typeof value !== "object") return false;
  const file = value as Partial<ClinicalAudioFile>;
  return typeof file.size === "number" && typeof file.type === "string" && typeof file.name === "string" && typeof file.arrayBuffer === "function";
}
export const clinicalAudioFileSchema = z.custom<ClinicalAudioFile>(audioFile, "Selecione um arquivo de áudio.")
  .refine((file) => audioFile(file) && file.size > 0 && file.size <= CLINICAL_AUDIO_MAX_BYTES, "Envie um áudio não vazio de até 25 MB.")
  .refine((file) => audioFile(file) && /\.(mp3|m4a|wav|ogg|webm|flac)$/i.test(file.name) && (!file.type || (CLINICAL_AUDIO_TYPES as readonly string[]).includes(file.type.toLowerCase())), "Use um arquivo MP3, M4A, WAV, OGG, WebM ou FLAC.");
export const clinicalAudioRequestSchema = z.object({
  appointmentId: z.string().trim().min(1, "Selecione a sessão deste áudio."),
  confirmed: z.literal("yes", { errorMap: () => ({ message: "Confirme a autorização e o envio deste áudio para transcrição por IA." }) }),
  file: clinicalAudioFileSchema,
});
