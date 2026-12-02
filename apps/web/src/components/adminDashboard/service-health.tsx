import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ADMIN_SERVICE_STATUS } from "@/constants/admin";
import type { AdminHealthView, ServiceStatus } from "@/types/admin";
import { adminDateTime, adminNumber } from "./formatters";

export function ServiceHealth({ health }: { health: AdminHealthView }) {
  const labels = new Map(health.services.map((service) => [service.service, service.label]));
  return <section aria-labelledby="admin-services-title" className="space-y-4">
    <div><h2 id="admin-services-title" className="text-xl font-semibold">Serviços e integrações</h2><p className="mt-1 text-sm text-muted-foreground">Cada resultado descreve a verificação indicada. Configurado não significa testado; disponibilidade não comprova entrega de mensagens.</p></div>
    {health.services.length === 0 && <Card className="p-5 text-sm text-muted-foreground">Nenhuma verificação disponível. Atualize as verificações para consultar os serviços.</Card>}
    <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {health.services.map((service) => {
        const status = ADMIN_SERVICE_STATUS[service.status] || ADMIN_SERVICE_STATUS.unknown;
        return <Card key={service.service} className="min-w-0 space-y-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{service.label}</h3><Badge tone={status.tone}>{status.label}</Badge></div>
          <p className="break-words text-sm text-muted-foreground">{service.message}</p>
          <p className="text-xs text-muted-foreground">{adminDateTime(service.checkedAt)} · horário de Brasília</p>
          {service.latencyMs !== null && <p className="text-xs tabular-nums text-muted-foreground">Resposta em {adminNumber(service.latencyMs)} ms</p>}
        </Card>;
      })}
    </div>
    <Card className="min-w-0 overflow-hidden p-5">
      <h3 className="font-semibold">Histórico de verificações</h3>
      <p className="mb-3 mt-1 text-xs text-muted-foreground">Horários de Brasília. O histórico registra resultados, sem credenciais ou dados de pacientes.</p>
      <Table aria-label="Histórico de verificações"><TableHeader><TableRow><TableHead>Quando</TableHead><TableHead>Serviço</TableHead><TableHead>Resultado</TableHead><TableHead>Código</TableHead><TableHead className="text-right">Duração</TableHead></TableRow></TableHeader>
        <TableBody>{health.history.map((event) => {
          const status = ADMIN_SERVICE_STATUS[event.status as ServiceStatus] || ADMIN_SERVICE_STATUS.unknown;
          return <TableRow key={event.id}><TableCell className="whitespace-nowrap tabular-nums">{adminDateTime(event.checkedAt)}</TableCell><TableCell>{labels.get(event.service) || event.service}</TableCell><TableCell><Badge tone={status.tone}>{status.label}</Badge></TableCell><TableCell className="max-w-64 break-words font-mono text-xs">{event.code || "—"}</TableCell><TableCell className="whitespace-nowrap text-right tabular-nums">{event.latencyMs === null ? "—" : `${adminNumber(event.latencyMs)} ms`}</TableCell></TableRow>;
        })}{health.history.length === 0 && <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground">Nenhuma verificação registrada.</TableCell></TableRow>}</TableBody>
      </Table>
    </Card>
  </section>;
}
