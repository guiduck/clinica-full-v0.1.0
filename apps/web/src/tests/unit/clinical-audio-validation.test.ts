import { afterEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, rm, writeFile, utimes, access } from "node:fs/promises";
import { join, dirname, basename, resolve } from "node:path";
import { tmpdir } from "node:os";
import { clinicalAudioRequestSchema, CLINICAL_AUDIO_MAX_BYTES } from "@/utils/validators/clinical-audio";
import { decryptClinicalAudio, encryptClinicalAudio } from "@/services/clinical-audio/audio-envelope";
import { cleanupExpiredClinicalAudioTemp, parseClinicalAudioProbe } from "@/services/clinical-audio/audio-media";

afterEach(() => vi.unstubAllEnvs());
const file = (changes = {}) => ({ name: "session.webm", type: "audio/webm", size: 100, arrayBuffer: async () => new ArrayBuffer(100), ...changes });
const probe = (duration?: string, changes = {}) => ({ format: { format_name: "matroska,webm", duration }, streams: [{ codec_type: "audio" }], ...changes });
describe("clinical audio validation and privacy", () => {
  it("requires an explicit confirmation and a bounded permitted audio file", () => {
    expect(clinicalAudioRequestSchema.safeParse({ appointmentId: "session", confirmed: "yes", file: file() }).success).toBe(true);
    for (const invalid of [undefined, "a-file", file({ size: 0 }), file({ size: CLINICAL_AUDIO_MAX_BYTES + 1 }), file({ name: "secret.pdf", type: "application/pdf" })]) {
      expect(clinicalAudioRequestSchema.safeParse({ appointmentId: "session", confirmed: "yes", file: invalid }).success).toBe(false);
    }
    expect(clinicalAudioRequestSchema.safeParse({ appointmentId: "session", confirmed: "no", file: file() }).success).toBe(false);
  });
  it("encrypts the audio as an authenticated binary envelope, without changing the clinical key", () => {
    vi.stubEnv("SENSITIVE_DATA_ENCRYPTION_KEY", "a".repeat(64));
    const source = Buffer.from("PRIVATE PATIENT AUDIO CONTENT");
    const encrypted = encryptClinicalAudio(source, "owner/patient/object");
    expect(encrypted.subarray(0, 4).toString()).toBe("CFA1");
    expect(encrypted.includes(source)).toBe(false);
    expect(decryptClinicalAudio(encrypted, "owner/patient/object")).toEqual(source);
    expect(encryptClinicalAudio(source, "owner/patient/object")).not.toEqual(encrypted);
    expect(() => decryptClinicalAudio(encrypted, "other-owner/other-patient/object")).toThrow("Não foi possível abrir");
  });
  it("rejects tampering and missing encryption configuration", () => {
    vi.stubEnv("SENSITIVE_DATA_ENCRYPTION_KEY", "b".repeat(64));
    const encrypted = encryptClinicalAudio(Buffer.from("private audio"), "private-key");
    encrypted[encrypted.length - 1] ^= 1;
    expect(() => decryptClinicalAudio(encrypted, "private-key")).toThrow("Não foi possível abrir");
    vi.stubEnv("SENSITIVE_DATA_ENCRYPTION_KEY", "");
    expect(() => encryptClinicalAudio(Buffer.from("audio"), "private-key")).toThrow("não foi configurada");
  });
  it("validates audio containers and rejects video or multiple audio streams", () => {
    expect(parseClinicalAudioProbe(probe("5399.5"))).toBe(5399.5);
    for (const invalid of [probe("5401"), probe("0"), probe("not-seconds"), probe("30", { streams: [{ codec_type: "video" }] }), probe("30", { streams: [{ codec_type: "audio" }, { codec_type: "audio" }] }), { format: { format_name: "hls", duration: "30" }, streams: [{ codec_type: "audio" }] }]) {
      expect(() => parseClinicalAudioProbe(invalid)).toThrow();
    }
  });
  it("allows a missing WebM duration only for complete decoding and later MP3 inspection", () => {
    expect(parseClinicalAudioProbe(probe())).toBeNull();
    expect(parseClinicalAudioProbe(probe("N/A"))).toBeNull();
  });
  it("reaps expired private plaintext work files after a crash while leaving active work alone", async () => {
    const stale = await mkdtemp(join(tmpdir(), "clinica-session-audio-"));
    const fresh = await mkdtemp(join(tmpdir(), "clinica-session-audio-"));
    try {
      await writeFile(join(stale, "input.bin"), "synthetic audio");
      await utimes(stale, new Date(0), new Date(0));
      await cleanupExpiredClinicalAudioTemp();
      await expect(access(stale)).rejects.toMatchObject({ code: "ENOENT" });
      await expect(access(fresh)).resolves.toBeUndefined();
    } finally {
      for (const directory of [stale, fresh]) {
        if (dirname(resolve(directory)) === resolve(tmpdir()) && basename(directory).startsWith("clinica-session-audio-")) await rm(directory, { recursive: true, force: true });
      }
    }
  });
});
