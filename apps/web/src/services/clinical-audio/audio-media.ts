import { spawn } from "node:child_process";
import { mkdtemp, chmod, writeFile, readFile, rm, stat, lstat, readdir } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { z } from "zod";
import { DomainError } from "@/lib/errors/domain-errors";
import { CLINICAL_AUDIO_MAX_BYTES, CLINICAL_AUDIO_MAX_SECONDS } from "@/utils/validators/clinical-audio";

const probeSchema = z.object({
  format: z.object({ format_name: z.string(), duration: z.string().optional() }),
  streams: z.array(z.object({ codec_type: z.string(), duration: z.string().optional() })).min(1).max(8),
});
const FORMATS = new Set(["mp3", "mov", "mp4", "m4a", "3gp", "3g2", "mj2", "wav", "ogg", "matroska", "webm", "flac"]);
export function parseClinicalAudioProbe(value: unknown) {
  const result = probeSchema.safeParse(value);
  if (!result.success) throw new DomainError("VALIDATION", "Não foi possível conferir o conteúdo do áudio.");
  const { format, streams } = result.data;
  const validFormat = format.format_name.split(",").some((name) => FORMATS.has(name));
  if (!validFormat || streams.length !== 1 || streams[0].codec_type !== "audio") throw new DomainError("VALIDATION", "Envie um arquivo contendo somente uma faixa de áudio, sem vídeo.");
  const declared = format.duration ?? streams[0].duration;
  // MediaRecorder WebM often omits duration. Decode the complete bounded input,
  // then inspect the prepared MP3 instead of silently cutting the source.
  if (declared === undefined || declared === "N/A") return null;
  const seconds = Number(declared);
  if (!Number.isFinite(seconds) || seconds <= 0 || seconds > CLINICAL_AUDIO_MAX_SECONDS) throw new DomainError("VALIDATION", "Envie um áudio válido com duração de até 90 minutos. O áudio não será cortado automaticamente.");
  return seconds;
}

function run(binary: string, args: string[], timeout: number, maxStdout = 64 * 1024): Promise<Buffer> {
  return new Promise((resolveRun, reject) => {
    const child = spawn(binary, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    const chunks: Buffer[] = []; let bytes = 0; let settled = false; let stoppedError: DomainError | undefined;
    const finish = (error?: DomainError) => {
      if (settled) return; settled = true; clearTimeout(timer);
      if (error) { reject(error); return; }
      resolveRun(Buffer.concat(chunks));
    };
    const stop = (error: DomainError) => {
      stoppedError = error;
      // Wait for close before deleting plaintext temporary files, including on Windows.
      if (!child.kill("SIGKILL")) finish(error);
    };
    const timer = setTimeout(() => stop(new DomainError("VALIDATION", "O áudio não pôde ser preparado no tempo permitido. Tente um arquivo menor ou importe o texto.")), timeout);
    child.stdout.on("data", (chunk: Buffer) => {
      bytes += chunk.length;
      if (bytes > maxStdout) { stop(new DomainError("VALIDATION", "O arquivo retornou metadados inválidos.")); return; }
      chunks.push(chunk);
    });
    child.stderr.resume();
    child.once("error", () => finish(new DomainError("CONFIGURATION", "O processamento de áudio está indisponível. Importe a transcrição em texto ou avise o responsável técnico.")));
    child.once("close", (code) => finish(stoppedError ?? (code === 0 ? undefined : new DomainError("VALIDATION", "Não foi possível ler este arquivo de áudio. Confira o formato ou importe o texto."))));
  });
}
async function probe(path: string) {
  const result = await run(process.env.FFPROBE_PATH?.trim() || "ffprobe", ["-v", "error", "-protocol_whitelist", "file,pipe", "-show_entries", "format=format_name,duration:stream=codec_type,duration", "-of", "json", path], 20_000);
  try { return parseClinicalAudioProbe(JSON.parse(result.toString("utf8"))); }
  catch (error) { if (error instanceof DomainError) throw error; throw new DomainError("VALIDATION", "O arquivo de áudio contém metadados inválidos."); }
}
export async function normalizeClinicalAudio(source: Uint8Array) {
  if (!source.length || source.length > CLINICAL_AUDIO_MAX_BYTES) throw new DomainError("VALIDATION", "Envie um áudio não vazio de até 25 MB.");
  const directory = await mkdtemp(join(tmpdir(), "clinica-session-audio-"));
  try {
    await chmod(directory, 0o700);
    const input = join(directory, "input.bin"); const output = join(directory, "prepared.mp3");
    await writeFile(input, source, { flag: "wx", mode: 0o600 });
    const seconds = await probe(input);
    // The disk safety cap is deliberately above the acceptance limit: reaching
    // it always rejects the result instead of accepting a clipped recording.
    await run(process.env.FFMPEG_PATH?.trim() || "ffmpeg", ["-nostdin", "-hide_banner", "-v", "error", "-protocol_whitelist", "file,pipe", "-threads", "1", "-i", input, "-map", "0:a:0", "-vn", "-ac", "1", "-ar", "16000", "-codec:a", "libmp3lame", "-b:a", "32k", "-threads", "1", "-fs", String(CLINICAL_AUDIO_MAX_BYTES + 65536), "-f", "mp3", output], 180_000);
    await chmod(output, 0o600);
    const info = await stat(output);
    if (info.size <= 0 || info.size > CLINICAL_AUDIO_MAX_BYTES) throw new DomainError("VALIDATION", "O áudio preparado excede 25 MB. Importe a transcrição em texto.");
    const preparedSeconds = await probe(output);
    if (preparedSeconds === null) throw new DomainError("VALIDATION", "Não foi possível conferir a duração completa do áudio preparado.");
    if (seconds !== null && Math.abs(preparedSeconds - seconds) > 2) throw new DomainError("VALIDATION", "A duração mudou durante a preparação do áudio. O arquivo não será enviado cortado; importe o texto ou outro áudio.");
    return { bytes: await readFile(output), seconds: preparedSeconds };
  } finally {
    const owned = dirname(resolve(directory)) === resolve(tmpdir()) && basename(directory).startsWith("clinica-session-audio-");
    if (owned) await rm(directory, { recursive: true, force: true });
  }
}

/** Reap only this process user's own expired work folders after a hard crash. */
export async function cleanupExpiredClinicalAudioTemp() {
  const root = resolve(tmpdir());
  const entries = await readdir(root, { withFileTypes: true });
  const cutoff = Date.now() - 30 * 60_000;
  const folders = entries.filter((entry) => entry.isDirectory() && !entry.isSymbolicLink() && /^clinica-session-audio-[a-zA-Z0-9]{6}$/.test(entry.name)).slice(0, 50);
  for (const folder of folders) {
    const path = resolve(root, folder.name);
    if (dirname(path) !== root) continue;
    try {
      const info = await lstat(path);
      const sameUser = !process.getuid || info.uid === process.getuid();
      if (info.isDirectory() && !info.isSymbolicLink() && sameUser && info.mtimeMs < cutoff) await rm(path, { recursive: true, force: true });
    } catch { /* A concurrent worker may already have removed the work folder. */ }
  }
}
