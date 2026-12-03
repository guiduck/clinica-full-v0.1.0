import type { ClinicalWorkspaceView } from "@/types/clinical-ai";

const formatter = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
export function clinicalDate(value: string | null) {
  if (!value) return "Ainda não registrado";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? formatter.format(date) : "Data indisponível";
}
export function clinicalVideoLink(value: string | null | undefined) {
  if (!value) return null;
  try { const address = new URL(value); return ["https:", "http:"].includes(address.protocol) && !address.username && !address.password ? address.toString() : null; }
  catch { return null; }
}
export function transcriptFor(view: ClinicalWorkspaceView, appointmentId: string) {
  return view.transcripts.filter((item) => item.appointmentId === appointmentId).sort((left, right) => right.version - left.version)[0];
}
export function clinicalStatus(status: string) {
  const names: Record<string, string> = { uploading: "Preparando áudio", queued: "Na fila", processing: "Processando", draft: "Rascunho para revisão", reviewed: "Revisado pelo profissional", failed: "Falha no processamento", canceled: "Cancelado", discarded: "Descartado", consumed: "Texto já adicionado como fonte" };
  return names[status] ?? "Estado não informado";
}
