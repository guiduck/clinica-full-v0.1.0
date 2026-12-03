"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { getClinicalWorkspaceAction } from "@/actions/clinical-ai";
import { useClinicalWorkspacePolling } from "@/hooks/use-clinical-workspace-polling";
import { useDiscardConfirmation } from "@/hooks/use-discard-confirmation";
import { DiscardConfirmation } from "@/components/feedback/discard-confirmation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import type { ClinicalWorkspaceView } from "@/types/clinical-ai";
import { ClinicalConsentEditor } from "./consent-editor";
import { clinicalDate, clinicalVideoLink, transcriptFor } from "./formatters";
import { SummaryRecord } from "./summary-record";
import { SummaryRequest } from "./summary-request";
import { TranscriptEditor } from "./transcript-editor";
import { WorkspaceFeedbackMessage, type WorkspaceFeedback } from "./workspace-feedback";

type ClinicalWorkspaceProps = { patientId: string; initialView: ClinicalWorkspaceView; initialAppointmentId?: string; onDirtyChange?: (dirty: boolean) => void };
export function ClinicalWorkspace(props: ClinicalWorkspaceProps) {
  return <ClinicalWorkspaceSession key={props.patientId} {...props} />;
}
function ClinicalWorkspaceSession({ patientId, initialView, initialAppointmentId, onDirtyChange }: ClinicalWorkspaceProps) {
  const [view, setView] = useState(initialView);
  const [appointmentId, setAppointmentId] = useState(initialAppointmentId || initialView.appointments[0]?.id || "");
  const currentAppointment = useRef(appointmentId);
  const [transcriptDirty, setTranscriptDirty] = useState(false);
  const [consentDirty, setConsentDirty] = useState(false);
  const [summaryDirty, setSummaryDirty] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<WorkspaceFeedback>(null);
  const [refreshing, startRefresh] = useTransition();
  const dirty = transcriptDirty || consentDirty || Object.values(summaryDirty).some(Boolean);
  const sessionDirty = transcriptDirty || view.summaries.some((summary) => summary.kind === "session" && summary.appointmentId === appointmentId && summaryDirty[summary.id]);
  const discard = useDiscardConfirmation(sessionDirty);
  const trackSummaryDirty = useCallback((id: string, value: boolean) => setSummaryDirty((current) => current[id] === value ? current : { ...current, [id]: value }), []);
  useEffect(() => { onDirtyChange?.(dirty); return () => onDirtyChange?.(false); }, [dirty, onDirtyChange]);
  useEffect(() => { setView(initialView); }, [initialView]);
  const refresh = useCallback(async (selectedAppointmentId = appointmentId) => {
    try {
      const result = await getClinicalWorkspaceAction(patientId, selectedAppointmentId || undefined);
      if (currentAppointment.current !== selectedAppointmentId) return undefined;
      if (result.ok && result.data) { setView(result.data); return result.data; }
      setFeedback({ ok: false, message: "Não foi possível atualizar os registros. O texto em edição foi preservado." });
    } catch { if (currentAppointment.current === selectedAppointmentId) setFeedback({ ok: false, message: "Não foi possível atualizar os registros. O texto em edição foi preservado." }); }
    return undefined;
  }, [patientId, appointmentId]);
  const active = view.summaries.some((item) => ["queued", "processing"].includes(item.status)) || view.audioJobs.some((item) => ["queued", "processing"].includes(item.status));
  const pollingError = useCallback((message: string) => setFeedback({ ok: false, message }), []);
  useClinicalWorkspacePolling({ patientId, appointmentId, active, onUpdate: setView, onError: pollingError });
  const selected = view.appointments.find((item) => item.id === appointmentId);
  const videoLink = clinicalVideoLink(selected?.videoUrl);
  const sessionSummaries = view.summaries.filter((item) => item.kind === "session" && item.appointmentId === appointmentId);
  const longitudinal = view.summaries.filter((item) => item.kind === "longitudinal");
  const hasSessionPending = sessionSummaries.some((item) => ["queued", "processing"].includes(item.status));
  const hasLongitudinalPending = longitudinal.some((item) => ["queued", "processing"].includes(item.status));
  const hasSavedTranscript = Boolean(transcriptFor(view, appointmentId) && !transcriptFor(view, appointmentId)?.deleted);
  const hasSessionSources = hasSavedTranscript || Boolean(view.evolutionAppointmentIds?.includes(appointmentId));
  const hasAnySources = view.canGenerateLongitudinal;
  function selectAppointment(value: string) {
    discard.requestDiscard(() => {
      currentAppointment.current = value; setAppointmentId(value); setTranscriptDirty(false); setFeedback(null);
      const address = new URL(window.location.href);
      if (address.pathname === `/pacientes/${patientId}`) {
        address.searchParams.set("tab", "sessoes");
        if (value) address.searchParams.set("appointmentId", value);
        else address.searchParams.delete("appointmentId");
        window.history.replaceState(window.history.state, "", `${address.pathname}${address.search}${address.hash}`);
      }
      startRefresh(async () => { await refresh(value); });
    });
  }
  return <section className="min-w-0 space-y-6" aria-labelledby="clinical-workspace-title">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="clinical-workspace-title" className="text-xl font-semibold">Sessões, transcrições e sínteses</h2><p className="mt-1 max-w-3xl text-sm text-muted-foreground">As fontes ficam separadas dos rascunhos da IA e das versões revisadas pelo profissional. Salvar uma transcrição ou gerar uma síntese não finaliza uma consulta.</p></div><Button variant="outline" disabled={refreshing} onClick={() => startRefresh(async () => { await refresh(); })}>{refreshing ? "Atualizando registros…" : "Atualizar registros"}</Button></header>
    <WorkspaceFeedbackMessage feedback={feedback} />
    <ClinicalConsentEditor patientId={patientId} consent={view.consent} onRefresh={refresh} onDirtyChange={setConsentDirty} />
    <Card className="space-y-3 p-5"><Label htmlFor="clinical-workspace-appointment">Sessão deste paciente</Label><select id="clinical-workspace-appointment" name="appointmentId" className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm" value={appointmentId} onChange={(event) => selectAppointment(event.target.value)}><option value="">Selecione uma sessão</option>{view.appointments.map((item) => <option key={item.id} value={item.id}>{clinicalDate(item.startsAt)} · {item.type}</option>)}</select>
      {videoLink && <a className="inline-flex min-h-11 items-center font-medium text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" href={videoLink} target="_blank" rel="noreferrer noopener">Abrir videochamada em outra aba</a>}
      {view.appointments.length === 0 && <p className="text-sm text-muted-foreground">Agende uma sessão na aba Agenda para associar a transcrição ao atendimento correto.</p>}
      {view.hasOlderAppointments && <p className="text-sm text-muted-foreground">A lista mostra as consultas recentes. Abra uma sessão antiga pelo atalho da Agenda para trabalhar com seus registros.</p>}
      <p className="text-xs text-muted-foreground">O mesmo espaço pode ser retomado após a consulta. Não há captura automática do áudio do Google Meet. <Link className="font-medium text-primary underline" href="/ajuda/transcricoes">Ver opções de transcrição</Link>.</p>
    </Card>
    {selected && <>
      <TranscriptEditor key={appointmentId} patientId={patientId} appointmentId={appointmentId} view={view} onRefresh={refresh} onDirtyChange={setTranscriptDirty} />
      <section className="space-y-4" aria-labelledby="session-summary-title"><div><h3 id="session-summary-title" className="text-lg font-semibold">Resumo da sessão selecionada</h3><p className="mt-1 text-sm text-muted-foreground">Somente fontes já salvas entram na geração. Alterações ainda no editor não são enviadas.</p></div><SummaryRequest key={appointmentId} patientId={patientId} kind="session" appointmentId={appointmentId} allowed={view.consent.aiAllowed && view.consent.transcriptAllowed} ready={view.aiReady} hasSources={hasSessionSources} hasPending={hasSessionPending} onRefresh={refresh} />{sessionSummaries.map((summary) => <SummaryRecord key={summary.id} patientId={patientId} summary={summary} aiAllowed={view.consent.aiAllowed} onRefresh={refresh} onDirtyChange={trackSummaryDirty} />)}{sessionSummaries.length === 0 && <p className="text-sm text-muted-foreground">Nenhum resumo gerado para esta sessão.</p>}</section>
    </>}
    <section className="space-y-4 border-t pt-6" aria-labelledby="longitudinal-summary-title"><div><h3 id="longitudinal-summary-title" className="text-lg font-semibold">Síntese do acompanhamento</h3><p className="mt-1 text-sm text-muted-foreground">Organize relatos, observações e combinados a partir de evoluções profissionais e resumos de sessões já revisados. A IA não atribui diagnóstico nem substitui sua avaliação.</p></div><SummaryRequest patientId={patientId} kind="longitudinal" allowed={view.consent.aiAllowed && view.consent.transcriptAllowed} ready={view.aiReady} hasSources={hasAnySources} hasPending={hasLongitudinalPending} onRefresh={refresh} />{longitudinal.map((summary) => <SummaryRecord key={summary.id} patientId={patientId} summary={summary} aiAllowed={view.consent.aiAllowed} onRefresh={refresh} onDirtyChange={trackSummaryDirty} />)}{longitudinal.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma síntese do acompanhamento gerada.</p>}</section>
    {view.hasOlderSummaries && <p className="text-xs text-muted-foreground">Existem versões anteriores preservadas que não estão nesta lista de registros recentes.</p>}
    <DiscardConfirmation open={discard.open} onCancel={discard.cancelDiscard} onConfirm={discard.confirmDiscard} />
  </section>;
}
