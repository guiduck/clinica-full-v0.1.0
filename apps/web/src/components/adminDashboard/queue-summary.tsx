import { Card } from "@/components/ui/card";
import { adminNumber } from "./formatters";
import type { AdminHealthView } from "@/types/admin";

export function QueueSummary({ queue }: { queue: AdminHealthView["queue"] }) {
  if (!queue.available) return <section aria-labelledby="admin-queues-title" className="space-y-3"><h2 id="admin-queues-title" className="text-xl font-semibold">Filas de processamento</h2><Card className="p-5"><p className="font-medium text-warning">Consulta das filas indisponível</p><p className="mt-2 text-sm text-muted-foreground">Não foi possível obter as contagens atuais. Atualize as verificações para tentar novamente.</p></Card></section>;
  const metrics = [
    { label: "Mensagens pendentes", value: queue.scheduledPending, warning: false },
    { label: "Mensagens com falha", value: queue.scheduledFailed, warning: true },
    { label: "Assistente pendente", value: queue.assistantPending, warning: false },
    { label: "Assistente com falha", value: queue.assistantFailed, warning: true },
    { label: "Respostas com entrega incerta", value: queue.assistantUncertain, warning: true },
    { label: "Áudio e resumos pendentes", value: queue.clinicalPending ?? null, warning: false },
    { label: "Áudio e resumos com falha", value: queue.clinicalFailed ?? null, warning: true },
  ];
  return <section aria-labelledby="admin-queues-title" className="space-y-3">
    <h2 id="admin-queues-title" className="text-xl font-semibold">Filas de processamento</h2>
    <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">{metrics.map((metric) => <Card key={metric.label} className="min-w-0 p-4"><p className="text-sm text-muted-foreground">{metric.label}</p><p className={`mt-2 text-2xl font-semibold tabular-nums ${metric.warning && typeof metric.value === "number" && metric.value > 0 ? "text-warning" : "text-foreground"}`}>{adminNumber(metric.value)}</p></Card>)}</div>
    <p className="text-xs text-muted-foreground">Contagens atuais, independentes do período de IA. Entrega incerta exige conferência antes de reenviar; este painel não reprocessa mensagens.</p>
  </section>;
}
