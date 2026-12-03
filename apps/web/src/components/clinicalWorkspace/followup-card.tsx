"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { ClinicalWorkspaceView } from "@/types/clinical-ai";
import { clinicalDate } from "./formatters";

export function ClinicalFollowupCard({ patientId, view, onOpen }: { patientId: string; view: ClinicalWorkspaceView; onOpen: () => void }) {
  const summaries = view.summaries.filter((item) => item.kind === "longitudinal");
  const reviewed = summaries.filter((item) => item.status === "reviewed" && item.content).sort((left, right) => (right.reviewedAt ?? right.createdAt).localeCompare(left.reviewedAt ?? left.createdAt))[0];
  const hasPending = summaries.some((item) => ["queued", "processing", "draft"].includes(item.status));
  return <Card className="min-w-0 space-y-4 p-6" aria-labelledby={`clinical-followup-${patientId}`}>
    <div className="flex flex-wrap items-start justify-between gap-2"><h2 id={`clinical-followup-${patientId}`} className="font-semibold">Síntese do acompanhamento</h2>{reviewed && <Badge tone="success">Revisado pelo profissional</Badge>}</div>
    {reviewed?.content && <><p className="text-xs text-muted-foreground">Revisado em {clinicalDate(reviewed.reviewedAt)} · {reviewed.sources.length} fonte(s)</p><p className="line-clamp-6 whitespace-pre-wrap break-words text-sm">{reviewed.content.overview || "Consulte as seções e as fontes desta versão."}</p></>}
    {!reviewed && <p className="text-sm text-muted-foreground">Ainda não há uma síntese revisada. Adicione fontes de sessões e gere um rascunho para conferir antes de confirmar.</p>}
    {hasPending && <p className="text-sm text-warning">Há uma nova geração em processamento ou um rascunho aguardando revisão. A última versão revisada foi preservada.</p>}
    {reviewed?.stale && <p className="text-sm text-warning">Existem fontes alteradas desde esta versão. Confira uma atualização antes de utilizá-la como retrato atual.</p>}
    <Button variant="outline" onClick={onOpen}>Abrir sessões, fontes e sínteses</Button>
  </Card>;
}
