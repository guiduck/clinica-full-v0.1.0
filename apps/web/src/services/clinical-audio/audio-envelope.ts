import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { DomainError } from "@/lib/errors/domain-errors";
import { CLINICAL_AUDIO_MAX_BYTES } from "@/utils/validators/clinical-audio";

const MAGIC = Buffer.from("CFA1");
function aad(storageKey: string) { return Buffer.from(`clinica-full:clinical-audio:v1:${storageKey}`); }
function key() {
  const value = process.env.SENSITIVE_DATA_ENCRYPTION_KEY?.trim();
  if (!value) throw new DomainError("CONFIGURATION", "A proteção dos dados clínicos não foi configurada.");
  const bytes = /^[a-f\d]{64}$/i.test(value) ? Buffer.from(value, "hex") : Buffer.from(value, "base64");
  if (bytes.length !== 32) throw new DomainError("CONFIGURATION", "A proteção dos dados clínicos precisa ser conferida pelo responsável técnico.");
  return bytes;
}
export function encryptClinicalAudio(input: Uint8Array, storageKey: string) {
  if (!input.length || input.length > CLINICAL_AUDIO_MAX_BYTES) throw new DomainError("VALIDATION", "O áudio excede o limite permitido.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(aad(storageKey));
  const encrypted = Buffer.concat([cipher.update(input), cipher.final()]);
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), encrypted]);
}
export function decryptClinicalAudio(input: Uint8Array, storageKey: string) {
  const bytes = Buffer.from(input);
  if (bytes.length <= 32 || bytes.length > CLINICAL_AUDIO_MAX_BYTES + 32 || !bytes.subarray(0, 4).equals(MAGIC)) throw new DomainError("VALIDATION", "O arquivo de áudio protegido é inválido.");
  const secret = key();
  try {
    const decipher = createDecipheriv("aes-256-gcm", secret, bytes.subarray(4, 16));
    decipher.setAAD(aad(storageKey)); decipher.setAuthTag(bytes.subarray(16, 32));
    return Buffer.concat([decipher.update(bytes.subarray(32)), decipher.final()]);
  } catch { throw new DomainError("VALIDATION", "Não foi possível abrir o áudio protegido."); }
}
