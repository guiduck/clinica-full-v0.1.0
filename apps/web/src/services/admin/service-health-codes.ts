import type { ServiceStatus } from "@/types/admin";

export const SERVICE_LABELS = {
  web: "Aplicação web",
  postgres: "PostgreSQL",
  redis: "Redis",
  worker: "Worker de mensagens",
  queues: "Filas de processamento",
  r2: "Armazenamento R2",
  twilio: "WhatsApp / Twilio",
  openai_extraction: "OpenAI: interpretação",
  openai_transcription: "OpenAI: transcrição",
  openai_clinical: "OpenAI: resumos de atendimento",
  email: "E-mail transacional",
  google: "Login Google",
} as const;
export type HealthService = keyof typeof SERVICE_LABELS;

export const HEALTH_MESSAGES = {
  PROCESS_OK: "O processo web respondeu. Isso não comprova a saúde do banco ou dos provedores.",
  DATABASE_OK: "Consulta de leitura ao PostgreSQL concluída.",
  REDIS_OK: "Redis respondeu ao PING em uma conexão dedicada.",
  WORKER_OK: "Heartbeat recente; filas e conversão de áudio disponíveis no worker.",
  WORKER_MISSING: "Nenhum heartbeat recebido. Confira se o worker atualizado está em execução.",
  WORKER_STALE: "O worker não atualiza o heartbeat há mais de 60 segundos.",
  WORKER_STOPPED: "O worker informou que foi encerrado.",
  WORKER_FFMPEG_MISSING: "Worker e filas ativos, mas FFmpeg ou FFprobe não está disponível. O processamento de áudio precisa de atenção.",
  WORKER_QUEUE_NOT_READY: "Worker ativo e FFmpeg disponível, mas a conexão ou a recuperação das filas ainda não está pronta.",
  WORKER_NOT_READY: "Worker ativo, mas FFmpeg e conexão ou recuperação das filas precisam de atenção.",
  QUEUES_OK: "Contagens consultadas no banco. Mensagens na fila não comprovam entrega.",
  QUEUES_FAILURES: "Há processamentos com falha. Confira o histórico antes de tentar novamente.",
  QUEUES_UNCERTAIN: "Há respostas com entrega incerta. Confira o recebimento antes de repetir uma operação.",
  QUEUES_UNAVAILABLE: "Não foi possível consultar as filas. Os totais estão indisponíveis.",
  R2_OK: "O bucket respondeu à consulta de metadados. Não foram gravados ou removidos arquivos.",
  TWILIO_OK: "Remetente ONLINE e callbacks correspondentes à configuração do aplicativo.",
  TWILIO_SANDBOX: "O remetente está no Sandbox de testes; templates próprios exigem o número de produção.",
  TWILIO_SENDER_MISSING: "O remetente configurado não foi localizado nesta consulta da conta Twilio.",
  TWILIO_OFFLINE: "O remetente Twilio não está ONLINE.",
  TWILIO_CALLBACKS: "Remetente ONLINE, mas webhook, método POST ou callback de status precisam ser conferidos.",
  MODEL_ACCESS_OK: "Acesso ao modelo confirmado. Esta consulta não executa inferência nem transcrição.",
  EMAIL_CONFIGURED: "Configuração de e-mail presente. A entrega de mensagens não foi testada.",
  GOOGLE_CONFIGURED: "Credenciais OAuth presentes. Login e consentimento Google não foram testados.",
  NOT_CONFIGURED: "Configuração obrigatória ausente ou inválida.",
  INVALID_RESPONSE: "O provedor retornou uma resposta inesperada; a disponibilidade não foi confirmada.",
  TIMEOUT: "A verificação excedeu o tempo limite.",
  CHECK_FAILED: "Não foi possível concluir a verificação. Nenhum erro interno foi exposto.",
  NOT_CHECKED: "Ainda não há verificação registrada para este serviço.",
  CHECK_STALE: "A última verificação tem mais de 5 minutos. Execute uma nova verificação.",
} as const;
export type HealthCode = keyof typeof HEALTH_MESSAGES | `HTTP_${number}`;
export const SERVICE_STATUSES: readonly ServiceStatus[] = ["healthy", "degraded", "unavailable", "configured", "not_configured", "unknown"];

export function safeHealthCode(value: string | null): HealthCode | null {
  if (!value) return null;
  if (Object.hasOwn(HEALTH_MESSAGES, value)) return value as HealthCode;
  if (/^HTTP_[1-5]\d{2}$/.test(value)) return value as HealthCode;
  return null;
}

export function healthMessage(code: HealthCode | null) {
  if (!code) return HEALTH_MESSAGES.NOT_CHECKED;
  if (/^HTTP_[1-5]\d{2}$/.test(code)) return `O provedor respondeu HTTP ${code.slice(5)}. A disponibilidade não foi confirmada; confira acesso e configuração.`;
  return HEALTH_MESSAGES[code as keyof typeof HEALTH_MESSAGES];
}
