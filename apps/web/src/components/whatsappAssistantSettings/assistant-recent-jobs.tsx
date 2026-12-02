import { ASSISTANT_JOB_LABELS } from "@/constants/whatsapp-assistant";
import type { AssistantSettingsView } from "./types";
import { formatBrazilianDate, formatTime24 } from "@/utils/formatters";

export function AssistantRecentJobs({ jobs }: { jobs: AssistantSettingsView["jobs"] }) {
  if (!jobs.length) return null;
  return <details className="border-t pt-3"><summary className="cursor-pointer py-2 text-sm font-medium">Processamentos recentes</summary><ul className="mt-2 divide-y text-xs">{jobs.map((job) => <li key={job.id} className="flex flex-wrap justify-between gap-2 py-3"><span>{formatBrazilianDate(job.createdAt)}, {formatTime24(job.createdAt)} · {job.direction === "inbound" ? "Recebida" : "Resposta"}</span><span>{ASSISTANT_JOB_LABELS[job.status] ?? "Em verificação"}{job.resultId && " · registro salvo"}</span></li>)}</ul><p className="mt-2 text-xs leading-5 text-muted-foreground">Processado não comprova entrega ao telefone. Se uma resposta tiver entrega incerta, envie MENU para retomar. Não repita o cadastro sem conferir os registros no aplicativo.</p></details>;
}
