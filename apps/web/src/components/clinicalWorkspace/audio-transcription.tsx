"use client";

import { useRef, useState, useTransition } from "react";
import { requestClinicalAudioAction, getClinicalAudioResultAction, cancelClinicalAudioAction } from "@/actions/clinical-audio";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ClinicalWorkspaceView } from "@/types/clinical-ai";
import { clinicalDate, clinicalStatus } from "./formatters";
import { WorkspaceFeedbackMessage, type WorkspaceFeedback } from "./workspace-feedback";

type AudioJob = ClinicalWorkspaceView["audioJobs"][number];
type Props = { patientId: string; appointmentId: string; jobs: AudioJob[]; allowed: boolean; aiReady: boolean; onRefresh: () => Promise<ClinicalWorkspaceView | undefined>; onUseText: (text: string, jobId: string) => void };

export function AudioTranscription({ patientId, appointmentId, jobs, allowed, aiReady, onRefresh, onUseText }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [pending, start] = useTransition();
  const [feedback, setFeedback] = useState<WorkspaceFeedback>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  function upload() {
    if (!file) { setFeedback({ ok: false, message: "Escolha o áudio da sessão." }); return; }
    if (file.size > 25 * 1024 * 1024) { setFeedback({ ok: false, message: "O áudio aceita até 25 MB. Exporte um arquivo menor sem cortar o conteúdo da sessão." }); return; }
    if (!confirmed) { setFeedback({ ok: false, message: "Confirme a autorização e o envio do áudio à OpenAI." }); return; }
    const data = new FormData(); data.set("appointmentId", appointmentId); data.set("file", file); data.set("confirmed", "yes");
    start(async () => {
      try { const result = await requestClinicalAudioAction(patientId, data); setFeedback(result); if (result.ok) { setFile(null); if (fileInput.current) fileInput.current.value = ""; setConfirmed(false); await onRefresh(); } }
      catch { setFeedback({ ok: false, message: "Não foi possível concluir o envio. Confira o histórico antes de tentar novamente." }); }
    });
  }
  return <details className="rounded-md border p-4"><summary className="min-h-8 cursor-pointer font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">Transcrever um áudio já gravado</summary><div className="mt-4 space-y-4">
    <p className="text-sm text-muted-foreground">Envie somente áudio autorizado, com até 25 MB e 90 minutos. O processamento usa a OpenAI e gera um texto para revisar. O app não grava a chamada nem captura o microfone.</p>
    <div><Label htmlFor={`clinical-audio-${appointmentId}`}>Arquivo de áudio da sessão</Label><Input ref={fileInput} id={`clinical-audio-${appointmentId}`} name="sessionAudio" className="mt-1.5" type="file" accept=".mp3,.m4a,.wav,.ogg,.webm,.flac,audio/mpeg,audio/mp4,audio/wav,audio/ogg,audio/webm,audio/flac" disabled={pending || !allowed || !aiReady} onChange={(event) => { setFile(event.target.files?.[0] ?? null); setFeedback(null); }} /></div>
    <label className="flex min-h-11 items-start gap-3 text-sm"><input className="mt-1 size-4 accent-primary" type="checkbox" checked={confirmed} disabled={pending || !allowed || !aiReady} onChange={(event) => setConfirmed(event.target.checked)} />Tenho autorização para este áudio e confirmo seu envio à OpenAI para transcrição, com consumo de IA. Revisarei o texto antes de salvar.</label>
    {!allowed && <p className="text-sm text-muted-foreground">Salve as permissões de transcrição e IA deste paciente antes de enviar áudio.</p>}
    {!aiReady && <p className="text-sm text-muted-foreground">Transcrição por IA indisponível no momento. Você pode colar o texto manualmente.</p>}
    <WorkspaceFeedbackMessage feedback={feedback} />
    <Button variant="outline" onClick={upload} disabled={pending || !allowed || !aiReady}>{pending ? "Enviando áudio…" : "Enviar áudio para transcrição"}</Button>
    {jobs.length > 0 && <ul className="space-y-3" aria-label="Processamentos de áudio desta sessão">{jobs.map((job) => <AudioJobRecord key={job.id} patientId={patientId} appointmentId={appointmentId} job={job} onRefresh={onRefresh} onUseText={onUseText} />)}</ul>}
  </div></details>;
}

function AudioJobRecord({ patientId, appointmentId, job, onRefresh, onUseText }: { patientId: string; appointmentId: string; job: AudioJob; onRefresh: Props["onRefresh"]; onUseText: Props["onUseText"] }) {
  const [pending, start] = useTransition();
  const [cancelConfirmed, setCancelConfirmed] = useState(false);
  const [feedback, setFeedback] = useState<WorkspaceFeedback>(null);
  const available = job.status === "draft";
  const cancellable = ["uploading", "queued", "processing", "draft"].includes(job.status);
  function read() {
    start(async () => {
      try {
        const result = await getClinicalAudioResultAction(patientId, job.id);
        if (!result.ok || !result.data || result.data.appointmentId !== appointmentId) { setFeedback({ ok: false, message: "Não foi possível carregar o resultado desta sessão." }); return; }
        onUseText(result.data.text, job.id); setFeedback({ ok: true, message: "Resultado pronto para revisão. Se houver alterações no editor, confirme sua substituição no aviso. O texto ainda precisa ser salvo como transcrição." });
      } catch { setFeedback({ ok: false, message: "Não foi possível abrir o resultado. Tente novamente." }); }
    });
  }
  function cancel() {
    if (!cancelConfirmed) { setFeedback({ ok: false, message: "Confirme o cancelamento deste processamento." }); return; }
    start(async () => {
      try { const result = await cancelClinicalAudioAction(patientId, job.id); setFeedback(result); if (result.ok) await onRefresh(); }
      catch { setFeedback({ ok: false, message: "Não foi possível cancelar agora. Atualize o histórico antes de repetir." }); }
    });
  }
  return <li className="space-y-3 rounded-md border bg-background p-3">
    <p className="text-sm font-medium">{clinicalStatus(job.status)} · {clinicalDate(job.createdAt)}</p>
    {job.audioSeconds !== null && <p className="text-xs text-muted-foreground">Áudio: {Math.round(job.audioSeconds)} segundos.</p>}
    {job.status === "failed" && <p className="text-sm text-destructive">Não foi possível transcrever este áudio. Nenhuma transcrição foi salva automaticamente; você pode enviar texto manual.</p>}
    {available && <Button variant="outline" onClick={read} disabled={pending}>Carregar resultado no editor</Button>}
    {cancellable && <div className="space-y-2"><label className="flex min-h-11 items-start gap-3 text-sm"><input className="mt-1 size-4 accent-primary" type="checkbox" checked={cancelConfirmed} disabled={pending} onChange={(event) => setCancelConfirmed(event.target.checked)} />Confirmo cancelar este processamento e descartar seu resultado. A transcrição já salva não será alterada; consumo de IA pode já ter ocorrido.</label><Button variant="ghost" onClick={cancel} disabled={pending}>Cancelar processamento de áudio</Button></div>}
    <WorkspaceFeedbackMessage feedback={job.status === "consumed" ? null : feedback} />
  </li>;
}
