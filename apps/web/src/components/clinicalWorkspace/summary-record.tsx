"use client";

import { useEffect, useState, useTransition } from "react";
import { discardClinicalSummaryAction, reviewClinicalSummaryAction } from "@/actions/clinical-ai";
import { CLINICAL_SUMMARY_FIELDS } from "@/constants/clinical-ai";
import { clinicalSummaryReviewSchema, type ClinicalSummaryContent } from "@/utils/validators/clinical-ai";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ClinicalSummaryView, ClinicalWorkspaceView } from "@/types/clinical-ai";
import { clinicalDate, clinicalStatus } from "./formatters";
import { SourceEvidence } from "./source-evidence";
import { WorkspaceFeedbackMessage, type WorkspaceFeedback } from "./workspace-feedback";

export function SummaryContent({ content }: { content: ClinicalSummaryContent }) {
  return <dl className="space-y-4">{CLINICAL_SUMMARY_FIELDS.map((field) => <div key={field.key}><dt className="text-sm font-medium">{field.label}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">{content[field.key] || "Não registrado nesta fonte."}</dd></div>)}</dl>;
}

export function SummaryRecord({ patientId, summary, aiAllowed, onRefresh, onDirtyChange }: { patientId: string; summary: ClinicalSummaryView; aiAllowed: boolean; onRefresh: () => Promise<ClinicalWorkspaceView | undefined>; onDirtyChange: (id: string, dirty: boolean) => void }) {
  const [content, setContent] = useState(summary.content);
  const [confirmed, setConfirmed] = useState(false);
  const [discardConfirmed, setDiscardConfirmed] = useState(false);
  const [pending, start] = useTransition();
  const [feedback, setFeedback] = useState<WorkspaceFeedback>(null);
  const draft = summary.status === "draft" && Boolean(content);
  const dirty = draft && JSON.stringify(content) !== JSON.stringify(summary.content);
  useEffect(() => { onDirtyChange(summary.id, dirty); return () => onDirtyChange(summary.id, false); }, [dirty, onDirtyChange, summary.id]);
  function review() {
    const parsed = clinicalSummaryReviewSchema.safeParse({ summaryId: summary.id, content, confirmed });
    if (!parsed.success) { setFeedback({ ok: false, message: parsed.error.issues[0]?.message ?? "Revise o rascunho." }); return; }
    start(async () => {
      try { const result = await reviewClinicalSummaryAction(patientId, parsed.data); setFeedback(result); if (result.ok) await onRefresh(); }
      catch { setFeedback({ ok: false, message: "Não foi possível confirmar a revisão. Seu texto foi preservado." }); }
    });
  }
  function discard() {
    if (!discardConfirmed) { setFeedback({ ok: false, message: "Confirme o descarte deste rascunho." }); return; }
    start(async () => {
      try { const result = await discardClinicalSummaryAction(patientId, summary.id); setFeedback(result); if (result.ok) { onDirtyChange(summary.id, false); await onRefresh(); } }
      catch { setFeedback({ ok: false, message: "Não foi possível descartar. Tente novamente." }); }
    });
  }
  const inProgress = ["queued", "processing"].includes(summary.status);
  const canDiscard = draft || inProgress || summary.status === "failed";
  const discardLabel = inProgress ? "Cancelar pedido" : "Descartar rascunho";
  return <Card className="min-w-0 space-y-4 p-5">
    <header className="flex flex-wrap items-start justify-between gap-2"><div><h4 className="font-semibold">{summary.kind === "session" ? "Resumo da sessão" : "Síntese do acompanhamento"}</h4><p className="mt-1 text-xs text-muted-foreground">Gerado em {clinicalDate(summary.createdAt)}{summary.reviewedAt && ` · revisado em ${clinicalDate(summary.reviewedAt)}`}</p></div><Badge tone={summary.status === "reviewed" ? "success" : "muted"}>{clinicalStatus(summary.status)}</Badge></header>
    {summary.stale && <p role="status" className="rounded-md border border-warning/30 bg-warning/5 p-3 text-sm text-warning">As fontes mudaram desde esta geração. Esta versão está desatualizada; gere um novo rascunho antes de aprovar.</p>}
    {inProgress && <p role="status" className="text-sm text-muted-foreground">Processamento em fila. Você pode continuar o atendimento e voltar depois; isso não salva uma evolução automaticamente.</p>}
    {summary.status === "failed" && <p role="status" className="text-sm text-destructive">Não foi possível gerar esta versão. Confira as fontes e solicite outra geração quando desejar. Nenhum registro profissional foi substituído.</p>}
    {draft && content && <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Rascunho da IA. Confira as fontes, corrija imprecisões e mantenha somente o que estiver fundamentado nos registros. Cada seção aceita até 6.000 caracteres; textos maiores ficam preservados para você ajustar.</p>
      {CLINICAL_SUMMARY_FIELDS.map((field) => <div key={field.key}><Label htmlFor={`summary-${summary.id}-${field.key}`}>{field.label}</Label><Textarea id={`summary-${summary.id}-${field.key}`} name={field.key} autoComplete="off" disabled={pending} className="mt-1.5 min-h-24" value={content[field.key]} onChange={(event) => setContent({ ...content, [field.key]: event.target.value })} /></div>)}
      <label className="flex min-h-11 items-start gap-3 text-sm"><input className="mt-1 size-4 accent-primary" type="checkbox" checked={confirmed} disabled={pending || summary.stale || !aiAllowed} onChange={(event) => setConfirmed(event.target.checked)} />Revisei todas as seções e as fontes. Confirmo este conteúdo como síntese revisada por mim.</label>
      <Button onClick={review} disabled={pending || summary.stale || !aiAllowed}>{pending ? "Salvando revisão…" : "Confirmar revisão e salvar síntese"}</Button>

    </div>}
    {!draft && summary.content && <details><summary className="min-h-11 cursor-pointer font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">Ler conteúdo desta versão</summary><div className="mt-3"><SummaryContent content={summary.content} /></div></details>}
    {canDiscard && <div className="space-y-2 border-t pt-3"><label className="flex min-h-11 items-start gap-3 text-sm"><input className="mt-1 size-4 accent-primary" type="checkbox" checked={discardConfirmed} disabled={pending} onChange={(event) => setDiscardConfirmed(event.target.checked)} />Confirmo descartar este rascunho; versões revisadas anteriores serão preservadas.</label><Button variant="outline" onClick={discard} disabled={pending}>{discardLabel}</Button>{inProgress && <p className="text-xs text-muted-foreground">Cancelar impede salvar o resultado. Uma chamada já iniciada pode ter consumo no provedor.</p>}</div>}
    <WorkspaceFeedbackMessage feedback={feedback} />
    <SourceEvidence patientId={patientId} sources={summary.sources} />
  </Card>;
}
