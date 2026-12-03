import type { ServiceStatus } from "@/types/admin";

export const ADMIN_PERIODS = [7, 30, 90] as const;

export const ADMIN_AI_SOURCES: Record<string, string> = {
  whatsapp_assistant: "Assistente WhatsApp",
  clinical_summary: "Resumos de atendimento",
  clinical_audio: "Áudio de sessões",
};

export const ADMIN_AI_OPERATIONS: Record<string, string> = {
  transcription: "Transcrição de áudio",
  extract_paciente: "Cadastro de paciente",
  extract_receita: "Registro de receita",
  extract_despesa: "Registro de despesa",
  session_summary: "Resumo da sessão",
  patient_followup_summary: "Síntese do acompanhamento",
};

export const ADMIN_SERVICE_STATUS: Record<ServiceStatus, { label: string; tone: "success" | "warning" | "danger" | "muted" | "default" }> = {
  healthy: { label: "Disponível", tone: "success" },
  degraded: { label: "Atenção", tone: "warning" },
  unavailable: { label: "Indisponível", tone: "danger" },
  configured: { label: "Configurado", tone: "default" },
  not_configured: { label: "Não configurado", tone: "warning" },
  unknown: { label: "Não verificado", tone: "muted" },
};

export const ADMIN_AI_STATUS: Record<string, { label: string; tone: "success" | "danger" | "warning" | "muted" }> = {
  success: { label: "Concluída", tone: "success" },
  succeeded: { label: "Concluída", tone: "success" },
  completed: { label: "Concluída", tone: "success" },
  failed: { label: "Falhou", tone: "danger" },
  error: { label: "Falhou", tone: "danger" },
  pending: { label: "Em andamento", tone: "warning" },
  started: { label: "Em andamento", tone: "warning" },
};
