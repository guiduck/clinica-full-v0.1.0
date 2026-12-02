import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ADMIN_AI_OPERATIONS, ADMIN_AI_SOURCES, ADMIN_AI_STATUS, ADMIN_PERIODS } from "@/constants/admin";
import type { AdminAiUsageView } from "@/types/admin";
import { adminCostBasis, adminDateTime, adminNumber, adminUrl, adminUsd } from "./formatters";

export function AiUsage({ usage, search }: { usage: AdminAiUsageView; search: string }) {
  if (!usage.available) return <section aria-labelledby="admin-ai-title" className="space-y-3"><h2 id="admin-ai-title" className="text-xl font-semibold">Uso de inteligência artificial</h2><Card className="p-5"><p className="font-medium text-warning">Consulta do uso de IA indisponível</p><p className="mt-2 text-sm text-muted-foreground">Não foi possível consultar os registros de IA. Recarregue a página para tentar novamente. Nenhum custo ou total é apresentado como zero nesta falha.</p></Card></section>;
  const hasCursor = new URLSearchParams(search).has("cursor");
  const noKnownCost = usage.totalRequests > 0 && usage.unknownCostRequests >= usage.totalRequests;
  const metrics = [
    { label: "Requisições registradas", value: adminNumber(usage.totalRequests) },
    { label: "Requisições com falha", value: adminNumber(usage.failedRequests) },
    { label: "Custo estimado conhecido", value: adminUsd(noKnownCost ? null : usage.estimatedCostUsd) },
    { label: "Registros sem estimativa", value: adminNumber(usage.unknownCostRequests) },
    { label: "Tokens de entrada / saída", value: `${adminNumber(usage.inputTokens)} / ${adminNumber(usage.outputTokens)}` },
    { label: "Áudio registrado", value: `${adminNumber(usage.audioSeconds)} s` },
  ];
  return <section aria-labelledby="admin-ai-title" className="min-w-0 space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="admin-ai-title" className="text-xl font-semibold">Uso de inteligência artificial</h2><p className="mt-1 text-sm text-muted-foreground">Últimos {usage.days} dias · horários de Brasília</p></div>
      <nav aria-label="Período do uso de IA" className="flex flex-wrap gap-2">{ADMIN_PERIODS.map((days) => <Button key={days} asChild variant={usage.days === days ? "default" : "outline"} size="sm"><Link aria-current={usage.days === days ? "page" : undefined} href={adminUrl(search, { days: String(days), cursor: null })}>{days} dias</Link></Button>)}</nav>
    </div>
    <p className="rounded-lg border bg-muted/40 p-4 text-sm text-muted-foreground">Custos estimados em dólares, não a fatura do provedor. Inclui somente chamadas registradas após a instrumentação. Valores sem estimativa não são tratados como custo zero.</p>
    <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">{metrics.map((metric) => <Card key={metric.label} className="min-w-0 p-4"><p className="text-sm text-muted-foreground">{metric.label}</p><p className="mt-2 break-words text-xl font-semibold tabular-nums">{metric.value}</p></Card>)}</div>
    <Card className="min-w-0 overflow-hidden p-5">
      <h3 className="mb-3 font-semibold">Consumo por origem, operação e modelo</h3>
      <Table aria-label="Consumo por origem, operação e modelo"><TableHeader><TableRow><TableHead>Origem</TableHead><TableHead>Operação</TableHead><TableHead>Modelo</TableHead><TableHead className="text-right">Requisições</TableHead><TableHead className="text-right">Estimativa USD</TableHead><TableHead className="text-right">Sem estimativa</TableHead></TableRow></TableHeader><TableBody>
        {usage.bySource.map((source) => <TableRow key={`${source.source}-${source.operation}-${source.model}`}><TableCell className="max-w-56 break-words">{ADMIN_AI_SOURCES[source.source] || source.source}</TableCell><TableCell className="max-w-56 break-words">{ADMIN_AI_OPERATIONS[source.operation] || source.operation}</TableCell><TableCell className="max-w-56 break-words font-mono text-xs">{source.model}</TableCell><TableCell className="text-right tabular-nums">{adminNumber(source.requests)}</TableCell><TableCell className="whitespace-nowrap text-right tabular-nums">{adminUsd(source.requests > 0 && source.unknownCosts >= source.requests ? null : source.estimatedCostUsd)}</TableCell><TableCell className="text-right tabular-nums">{adminNumber(source.unknownCosts)}</TableCell></TableRow>)}
        {usage.bySource.length === 0 && <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">Nenhum consumo registrado neste período.</TableCell></TableRow>}
      </TableBody></Table>
    </Card>
    <Card className="min-w-0 overflow-hidden p-5">
      <h3 className="font-semibold">Eventos de IA</h3><p className="mt-1 text-xs text-muted-foreground">{adminNumber(usage.events.length)} evento(s) nesta página. Apenas metadados operacionais; sem mensagens, áudios ou dados de pacientes.</p>
      <p className="mb-3 mt-2 text-xs leading-5 text-muted-foreground">“Concluída” indica uma resposta HTTP de sucesso do provedor de IA. Não confirma que o cadastro foi salvo. Operações pelo WhatsApp continuam exigindo CONFIRMAR com o código vigente.</p>
      <Table aria-label="Eventos de IA"><TableHeader><TableRow><TableHead>Quando</TableHead><TableHead>Origem / operação</TableHead><TableHead>Modelo</TableHead><TableHead>Resultado</TableHead><TableHead className="text-right">Tokens entrada / saída</TableHead><TableHead className="text-right">Tokens em cache</TableHead><TableHead className="text-right">Áudio</TableHead><TableHead className="text-right">Estimativa USD</TableHead><TableHead>Base da estimativa</TableHead><TableHead className="text-right">Duração</TableHead><TableHead>Código</TableHead></TableRow></TableHeader><TableBody>
        {usage.events.map((event) => {
          const status = ADMIN_AI_STATUS[event.status] || { label: "Não informado", tone: "muted" as const };
          return <TableRow key={event.id}><TableCell className="whitespace-nowrap tabular-nums">{adminDateTime(event.startedAt)}</TableCell><TableCell className="max-w-56 break-words"><span className="block">{ADMIN_AI_SOURCES[event.source] || event.source}</span><span className="text-xs text-muted-foreground">{ADMIN_AI_OPERATIONS[event.operation] || event.operation}</span></TableCell><TableCell className="max-w-56 break-words font-mono text-xs">{event.model}</TableCell><TableCell><Badge tone={status.tone}>{status.label}</Badge></TableCell><TableCell className="whitespace-nowrap text-right tabular-nums">{adminNumber(event.inputTokens)} / {adminNumber(event.outputTokens)}</TableCell><TableCell className="whitespace-nowrap text-right tabular-nums">{adminNumber(event.cachedInputTokens)}</TableCell><TableCell className="whitespace-nowrap text-right tabular-nums">{event.audioSeconds === null ? "Não informado" : `${adminNumber(event.audioSeconds)} s`}</TableCell><TableCell className="whitespace-nowrap text-right tabular-nums">{adminUsd(event.estimatedCostUsd)}</TableCell><TableCell className="max-w-48 text-xs">{adminCostBasis(event.costBasis)}</TableCell><TableCell className="whitespace-nowrap text-right tabular-nums">{event.durationMs === null ? "Não informado" : `${adminNumber(event.durationMs)} ms`}</TableCell><TableCell className="max-w-56 break-words font-mono text-xs">{event.errorCode || "—"}</TableCell></TableRow>;
        })}
        {usage.events.length === 0 && <TableRow><TableCell colSpan={11} className="py-8 text-center text-muted-foreground">Nenhum evento de IA encontrado neste período.</TableCell></TableRow>}
      </TableBody></Table>
      <nav aria-label="Paginação de eventos de IA" className="mt-4 flex flex-wrap justify-end gap-2">
        {hasCursor && <Button asChild variant="outline"><Link href={adminUrl(search, { cursor: null })}>Voltar ao início</Link></Button>}
        {usage.nextCursor && <Button asChild variant="outline"><Link href={adminUrl(search, { cursor: usage.nextCursor })}>Próximos eventos</Link></Button>}
      </nav>
    </Card>
  </section>;
}
