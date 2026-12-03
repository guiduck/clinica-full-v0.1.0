"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { deleteClinicalTranscriptsAction, getClinicalTranscriptAction, saveClinicalTranscriptAction } from "@/actions/clinical-ai";
import { CLINICAL_SOURCE_OPTIONS, CLINICAL_TRANSCRIPT_MAX } from "@/constants/clinical-ai";
import { clinicalTranscriptSchema, type ClinicalTranscriptInput } from "@/utils/validators/clinical-ai";
import { normalizeTranscriptImport } from "@/utils/normalizers/transcript-import";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DiscardConfirmation } from "@/components/feedback/discard-confirmation";
import { useDiscardConfirmation } from "@/hooks/use-discard-confirmation";
import type { ClinicalWorkspaceView } from "@/types/clinical-ai";
import { AudioTranscription } from "./audio-transcription";
import { transcriptFor } from "./formatters";
import { WorkspaceFeedbackMessage, type WorkspaceFeedback } from "./workspace-feedback";

type Props = { patientId: string; appointmentId: string; view: ClinicalWorkspaceView; onRefresh: () => Promise<ClinicalWorkspaceView | undefined>; onDirtyChange: (dirty: boolean) => void };
export function TranscriptEditor({ patientId, appointmentId, view, onRefresh, onDirtyChange }: Props) {
  const [version, setVersion] = useState(transcriptFor(view, appointmentId)?.version ?? 0);
  const [text, setText] = useState("");
  const [savedText, setSavedText] = useState("");
  const [source, setSource] = useState<ClinicalTranscriptInput["source"]>("manual");
  const [savedSource, setSavedSource] = useState<ClinicalTranscriptInput["source"]>("manual");
  const [audioJobId, setAudioJobId] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [pending, start] = useTransition();
  const [feedback, setFeedback] = useState<WorkspaceFeedback>(null);
  const [deleteConfirmed, setDeleteConfirmed] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const requestSequence = useRef(0);
  const dirty = text !== savedText || source !== savedSource || Boolean(audioJobId);
  const discard = useDiscardConfirmation(dirty);
  const latest = transcriptFor(view, appointmentId);
  const hasNewVersion = (latest?.version ?? 0) > version;
  const saveDisabled = pending || loading || loadFailed || !view.consent.transcriptAllowed || hasNewVersion;
  useEffect(() => { onDirtyChange(dirty); return () => onDirtyChange(false); }, [dirty, onDirtyChange]);
  const load = useCallback(async (readVersion?: number) => {
    const request = ++requestSequence.current; setLoading(true); setFeedback(null);
    try {
      const result = await getClinicalTranscriptAction(patientId, appointmentId, readVersion);
      if (request !== requestSequence.current) return;
      if (!result.ok || !result.data) { setLoadFailed(true); setFeedback({ ok: false, message: "Não foi possível abrir esta transcrição. O texto em edição foi preservado." }); return; }
      setText(result.data.text); setSavedText(result.data.text); setVersion(result.data.version); setLoadFailed(false); setAudioJobId(undefined);
      const parsedSource = clinicalTranscriptSchema.shape.source.safeParse(result.data.source);
      if (parsedSource.success) { setSource(parsedSource.data); setSavedSource(parsedSource.data); }
    } catch { if (request === requestSequence.current) { setLoadFailed(true); setFeedback({ ok: false, message: "Não foi possível carregar a transcrição. Tente recarregar a versão salva." }); } }
    finally { if (request === requestSequence.current) setLoading(false); }
  }, [patientId, appointmentId]);
  useEffect(() => { void load(); return () => { requestSequence.current += 1; }; }, [load]);
  function save() {
    const parsed = clinicalTranscriptSchema.safeParse({ appointmentId, expectedVersion: version, source, text, ...(audioJobId ? { audioJobId } : {}) });
    if (!parsed.success) { setFeedback({ ok: false, message: parsed.error.issues[0]?.message ?? "Revise a transcrição." }); input.current?.focus(); return; }
    start(async () => {
      try {
        const result = await saveClinicalTranscriptAction(patientId, parsed.data); setFeedback(result); if (!result.ok) return;
        setAudioJobId(undefined); setText(parsed.data.text); setSavedText(parsed.data.text); setSavedSource(parsed.data.source); setLoadFailed(true);
        const updated = await onRefresh(); const saved = updated && transcriptFor(updated, appointmentId);
        if (saved) { setVersion(saved.version); setLoadFailed(false); }
        else setFeedback({ ok: true, message: "Transcrição salva. Recarregue a versão salva antes de fazer outras alterações." });
      } catch { setLoadFailed(true); setFeedback({ ok: false, message: "Não foi possível confirmar o salvamento. Seu texto foi preservado; confira a versão salva antes de repetir." }); }
    });
  }
  async function importFile(file?: File) {
    if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error("O arquivo de texto aceita até 2 MB.");
      const imported = normalizeTranscriptImport(file.name, await file.text());
      if (imported.length > CLINICAL_TRANSCRIPT_MAX) throw new Error("O texto excede 200.000 caracteres. Nenhum conteúdo foi cortado ou importado.");
      discard.requestDiscard(() => { setText(imported); setSource("file"); setAudioJobId(undefined); setFeedback({ ok: true, message: "Texto importado no editor. Revise e clique em Salvar transcrição para persistir." }); });
    } catch (error) { setFeedback({ ok: false, message: error instanceof Error ? error.message : "Não foi possível importar o arquivo." }); }
  }
  function remove() {
    if (!deleteConfirmed) { setFeedback({ ok: false, message: "Confirme a exclusão das transcrições desta sessão." }); return; }
    start(async () => {
      try { const result = await deleteClinicalTranscriptsAction(patientId, appointmentId, { confirmed: true }); setFeedback(result); if (!result.ok) return; setText(""); setSavedText(""); setSource("manual"); setSavedSource("manual"); setAudioJobId(undefined); setDeleteConfirmed(false); const updated = await onRefresh(); if (updated) setVersion(transcriptFor(updated, appointmentId)?.version ?? version); }
      catch { setFeedback({ ok: false, message: "Não foi possível confirmar a exclusão. Atualize antes de repetir." }); }
    });
  }
  return <Card className="min-w-0 space-y-4 p-5">
    <div><h3 className="font-semibold">Transcrição desta sessão</h3><p className="mt-1 text-sm text-muted-foreground">Cole o texto completo, importe TXT/VTT/SRT ou carregue o resultado de um áudio. A fonte e a síntese ficam separadas. <Link className="font-medium text-primary underline" href="/ajuda/transcricoes">Como obter o texto do Google Meet</Link>.</p></div>
    {loading && <p role="status">Carregando transcrição…</p>}
    {!view.consent.transcriptAllowed && <p className="text-sm text-warning">Salve a permissão de armazenamento para adicionar ou alterar transcrições.</p>}
    {hasNewVersion && <p role="status" className="text-sm text-warning">Há uma versão mais recente salva. Seu texto foi preservado; recarregue a fonte antes de salvar outra versão.</p>}
    <div className="grid gap-4 sm:grid-cols-2"><div><Label htmlFor={`transcript-source-${appointmentId}`}>Origem do texto</Label><select id={`transcript-source-${appointmentId}`} name="source" className="mt-1.5 min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm" value={source} disabled={pending || loading} onChange={(event) => { setSource(event.target.value as ClinicalTranscriptInput["source"]); if (event.target.value !== "audio") setAudioJobId(undefined); }}>{CLINICAL_SOURCE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div><div><Label htmlFor={`transcript-file-${appointmentId}`}>Importar arquivo de texto</Label><Input id={`transcript-file-${appointmentId}`} name="transcriptFile" className="mt-1.5" type="file" accept=".txt,.vtt,.srt,text/plain,text/vtt" disabled={saveDisabled} onChange={(event) => { void importFile(event.target.files?.[0]); event.target.value = ""; }} /></div></div>
    <div><Label htmlFor={`transcript-text-${appointmentId}`}>Texto transcrito da sessão</Label><Textarea ref={input} id={`transcript-text-${appointmentId}`} name="transcript" autoComplete="off" className="mt-1.5 min-h-64" value={text} disabled={pending || loading} onChange={(event) => setText(event.target.value)} placeholder="Cole aqui a transcrição para revisar…" /><p className="mt-2 text-xs tabular-nums text-muted-foreground">{text.length.toLocaleString("pt-BR")} / 200.000 caracteres · versão salva {version} · {dirty ? "Alterações não salvas" : "Sem alterações locais"}</p></div>
    <WorkspaceFeedbackMessage feedback={feedback} />
    <div className="flex flex-wrap gap-2"><Button onClick={save} disabled={saveDisabled}>{pending ? "Salvando transcrição…" : "Salvar transcrição"}</Button><Button variant="outline" disabled={pending || loading} onClick={() => discard.requestDiscard(() => { void load(); })}>Recarregar versão salva</Button></div>
    <AudioTranscription patientId={patientId} appointmentId={appointmentId} jobs={view.audioJobs.filter((job) => job.appointmentId === appointmentId)} allowed={view.consent.transcriptAllowed && view.consent.aiAllowed} aiReady={view.aiReady} onRefresh={onRefresh} onUseText={(value, jobId) => discard.requestDiscard(() => { setText(value); setSource("audio"); setAudioJobId(jobId); setFeedback({ ok: true, message: "Texto do áudio carregado para revisão. Salve a transcrição quando estiver correta." }); input.current?.focus(); })} />
    {latest && !latest.deleted && <details className="border-t pt-3"><summary className="min-h-11 cursor-pointer text-sm font-medium text-destructive focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">Excluir transcrições desta sessão</summary><div className="mt-2 space-y-3"><label className="flex min-h-11 items-start gap-3 text-sm"><input className="mt-1 size-4 accent-primary" type="checkbox" checked={deleteConfirmed} disabled={pending} onChange={(event) => setDeleteConfirmed(event.target.checked)} />Confirmo excluir os textos de transcrição desta sessão, incluindo versões anteriores. Sínteses dependentes poderão ficar desatualizadas.</label><Button variant="outline" onClick={remove} disabled={pending}>Confirmar exclusão das transcrições</Button></div></details>}
    <DiscardConfirmation open={discard.open} onCancel={discard.cancelDiscard} onConfirm={discard.confirmDiscard} />
  </Card>;
}
