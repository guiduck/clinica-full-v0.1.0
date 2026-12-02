import type { ScheduledMessageStatusView } from "@/types/messages";

export const SCHEDULED_MESSAGE_STATUS_LABELS: Readonly<Record<ScheduledMessageStatusView, string>> = {
  queued: "Na fila",
  processing: "Processando envio",
  sent: "Enviada",
  failed: "Falha no envio",
  canceled: "Cancelada",
};
