"use client";

import { useState, useTransition } from "react";
import { requestClinicalSummaryAction } from "@/actions/clinical-ai";
import { clinicalSummaryRequestSchema } from "@/utils/validators/clinical-ai";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { ClinicalWorkspaceView } from "@/types/clinical-ai";
import { WorkspaceFeedbackMessage, type WorkspaceFeedback } from "./workspace-feedback";

export function SummaryRequest({ patientId, kind, appointmentId, allowed, ready, hasSources, hasPending, onRefresh }: { patientId: string; kind: "session" | "longitudinal"; appointmentId?: string; allowed: boolean; ready: boolean; hasSources: boolean; hasPending: boolean; onRefresh: () => Promise<ClinicalWorkspaceView | undefined> }) {
  const [period, setPeriod] = useState("all");
  const [confirmed, setConfirmed] = useState(false);
  const [pending, start] = useTransition();
  const [feedback, setFeedback] = useState<WorkspaceFeedback>(null);
  function request() {
    const periodDays = period === "all" ? null : Number(period);
    const parsed = clinicalSummaryRequestSchema.safeParse({ kind, appointmentId, periodDays, confirmed });
    if (!parsed.success) { setFeedback({ ok: false, message: parsed.error.issues[0]?.message ?? "Confira a solicitação." }); return; }
    start(async () => {
      try { const result = await requestClinicalSummaryAction(patientId, parsed.data); setFeedback(result); if (result.ok) { setConfirmed(false); await onRefresh(); } }
      catch { setFeedback({ ok: false, message: "Não foi possível iniciar a geração. Confira o histórico antes de solicitar novamente." }); }
    });
  }
  return <div className="space-y-3 rounded-lg border bg-muted/20 p-4">
    {kind === "longitudinal" && <div><Label htmlFor="clinical-summary-period">Período das fontes</Label><select id="clinical-summary-period" name="periodDays" className="mt-1.5 min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm sm:w-auto" value={period} disabled={pending} onChange={(event) => setPeriod(event.target.value)}><option value="all">Todo o acompanhamento disponível</option><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option><option value="365">Últimos 365 dias</option></select></div>}
    {!allowed && <p className="text-sm text-muted-foreground">Ative e salve as permissões deste acompanhamento para solicitar IA.</p>}
    {!ready && <p className="text-sm text-muted-foreground">A IA está indisponível no momento. Você pode manter o trabalho manual.</p>}
    {!hasSources && kind === "session" && <p className="text-sm text-muted-foreground">Adicione uma transcrição salva ou um registro profissional elegível antes de gerar.</p>}
    {!hasSources && kind === "longitudinal" && <p className="text-sm text-muted-foreground">Revise um resumo de sessão ou salve uma evolução profissional antes de gerar a síntese do acompanhamento.</p>}
    {hasPending && <p role="status" className="text-sm text-muted-foreground">Já existe uma geração em processamento para este contexto. Aguarde o resultado.</p>}
    <label className="flex min-h-11 items-start gap-3 text-sm"><input className="mt-1 size-4 accent-primary" type="checkbox" checked={confirmed} disabled={pending || !allowed || !ready || !hasSources || hasPending} onChange={(event) => setConfirmed(event.target.checked)} />Confirmo enviar as fontes deste contexto à OpenAI para gerar este rascunho. Haverá consumo de IA; revisarei o resultado antes de confirmar.</label>
    <WorkspaceFeedbackMessage feedback={feedback} />
    <Button onClick={request} disabled={pending || !allowed || !ready || !hasSources || hasPending}>{pending ? "Solicitando geração…" : "Gerar rascunho com IA"}</Button>
  </div>;
}
