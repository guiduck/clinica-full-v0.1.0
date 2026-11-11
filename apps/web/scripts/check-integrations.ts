import { loadEnvConfig } from "@next/env";
import { spawnSync } from "node:child_process";
import { getWhatsAppConfig, isWhatsAppSandbox } from "@/services/notifications/whatsapp-config";
import { getR2Config } from "@/services/storage/r2-config";
import { getLegalConfig } from "@/services/legal/legal-config";
import { isEmailConfigured } from "@/services/email/email-config";
import { isDocumentStorageConfigured } from "@/services/storage/r2-storage";

loadEnvConfig(process.cwd());
let pending = 0;
function check(label: string, ok: boolean, note = "") { if (!ok) pending += 1; console.info(`${ok ? "OK" : "PENDENTE"} — ${label}${note ? ` (${note})` : ""}`); }
async function main() {
  check("PostgreSQL: variável configurada", Boolean(process.env.DATABASE_URL));
  check("Redis: variável configurada", Boolean(process.env.REDIS_URL));
  check("Criptografia: chave de 32 bytes", /^[a-f\d]{64}$/i.test(process.env.SENSITIVE_DATA_ENCRYPTION_KEY ?? "") || Buffer.from(process.env.SENSITIVE_DATA_ENCRYPTION_KEY ?? "", "base64").length === 32);
  check("E-mail transacional", isEmailConfigured(), "configuração não comprova entrega");
  check("Documentos locais", isDocumentStorageConfigured());
  check("R2 para produção", Boolean(getR2Config()));
  const twilio = getWhatsAppConfig();
  check("Twilio: SID, token e remetente", Boolean(twilio));
  check("Twilio: URL pública HTTPS do webhook", process.env.TWILIO_WEBHOOK_URL?.startsWith("https://") ?? false);
  check("Twilio: validação de assinatura habilitada", process.env.TWILIO_VALIDATE_SIGNATURE !== "false");
  check("OpenAI: chave configurada", Boolean(process.env.OPENAI_API_KEY?.trim()));
  check("Conversão de áudio FFmpeg", spawnSync(process.env.FFMPEG_PATH || "ffmpeg", ["-version"], { windowsHide: true, timeout: 5000, stdio: "ignore" }).status === 0);
  check("Identificação e contato jurídico", getLegalConfig().complete);
  if (twilio && process.argv.includes("--remote")) {
    const result = await fetch("https://messaging.twilio.com/v2/Channels/Senders?Channel=whatsapp&PageSize=100", { headers: { Authorization: `Basic ${Buffer.from(`${twilio.accountSid}:${twilio.authToken}`).toString("base64")}` }, signal: AbortSignal.timeout(15_000) });
    if (!result.ok) check("Twilio: consulta do sender", false, `HTTP ${result.status}; sem exibir credenciais`);
    else {
      const body = await result.json() as { senders?: { sender_id: string; status: string }[] };
      const sender = body.senders?.find((item) => item.sender_id === twilio.from);
      check("Twilio: sender próprio ONLINE", sender?.status?.toUpperCase() === "ONLINE", isWhatsAppSandbox() ? "Sandbox de testes" : sender?.status ?? "remetente não localizado");
    }
  } else console.info("A situação ONLINE e as aprovações Meta não foram verificadas remotamente. Use --remote após preencher o token.");
  console.info(`${pending} pendência(s). Nenhum valor secreto foi exibido; nenhuma mensagem foi enviada.`);
  process.exitCode = pending ? 1 : 0;
}
void main().catch(() => { console.error("Falha ao verificar integrações; confira acesso à rede e configuração."); process.exitCode = 1; });
