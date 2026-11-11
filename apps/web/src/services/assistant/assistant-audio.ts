import { spawn } from "node:child_process";
import { DomainError } from "@/lib/errors/domain-errors";
import { getWhatsAppConfig } from "@/services/notifications/whatsapp-config";

const MAX_BYTES = 10 * 1024 * 1024;
export function assertTwilioMediaUrl(value: string, accountSid: string) {
  const url = new URL(value);
  if (!/^AC[a-fA-F0-9]{32}$/.test(accountSid) || url.protocol !== "https:" || url.hostname !== "api.twilio.com" || url.port || url.username || url.password || url.search || url.hash || !new RegExp(`^/2010-04-01/Accounts/${accountSid}/Messages/(SM|MM)[a-fA-F0-9]{32}/Media/ME[a-fA-F0-9]{32}$`).test(url.pathname)) {
    throw new DomainError("VALIDATION", "Endereço de áudio não autorizado.");
  }
  return url;
}

export async function downloadAssistantAudio(mediaUrl: string) {
  const config = getWhatsAppConfig();
  if (!config) throw new DomainError("CONFIGURATION", "Twilio não configurada.");
  const url = assertTwilioMediaUrl(mediaUrl, config.accountSid);
  // Twilio returns a short-lived CDN URL for protected media. Never forward credentials.
  let response = await fetch(url, { redirect: "manual", headers: { Authorization: `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString("base64")}` }, signal: AbortSignal.timeout(20_000) });
  if ([301, 302, 303, 307, 308].includes(response.status)) {
    const location = response.headers.get("location");
    if (!location) throw new DomainError("VALIDATION", "Áudio indisponível.");
    const cdn = new URL(location);
    if (cdn.protocol !== "https:" || cdn.hostname !== "mms.twiliocdn.com" || cdn.port || cdn.username || cdn.password) throw new DomainError("VALIDATION", "Ative a proteção HTTP Auth de mídia na Twilio para processar áudios com segurança.");
    await response.body?.cancel();
    response = await fetch(cdn, { redirect: "error", signal: AbortSignal.timeout(20_000) });
  }
  if (!response.ok || !response.body) throw new DomainError("PROVIDER_FAILURE", "Não foi possível baixar o áudio com segurança. Envie os dados por texto.");
  if (Number(response.headers.get("content-length")) > MAX_BYTES) { await response.body.cancel(); throw new DomainError("VALIDATION", "Envie um áudio de até 10 MB e 2 minutos."); }
  const chunks: Uint8Array[] = []; let size = 0;
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length; if (size > MAX_BYTES) throw new DomainError("VALIDATION", "O áudio excede 10 MB."); chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export function convertAssistantAudio(source: Uint8Array): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const process = spawn(globalThis.process.env.FFMPEG_PATH?.trim() || "ffmpeg", ["-v", "error", "-i", "pipe:0", "-vn", "-ac", "1", "-ar", "16000", "-t", "121", "-f", "wav", "pipe:1"], { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
    const chunks: Buffer[] = []; let size = 0;
    const timer = setTimeout(() => { process.kill(); reject(new DomainError("VALIDATION", "Não foi possível converter o áudio no tempo permitido.")); }, 25_000);
    process.stdout.on("data", (chunk: Buffer) => { size += chunk.length; if (size > 4_000_000) process.kill(); else chunks.push(chunk); });
    process.stderr.resume(); process.stdin.on("error", () => undefined);
    process.on("error", () => { clearTimeout(timer); reject(new DomainError("CONFIGURATION", "A transcrição de áudio ainda não está disponível. Envie os dados por texto.")); });
    process.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0 || size <= 100 || size > 3_840_100) { reject(new DomainError("VALIDATION", "Envie um áudio válido de até 2 minutos ou escreva a mensagem.")); return; }
      resolve(Buffer.concat(chunks));
    });
    process.stdin.end(source);
  });
}
