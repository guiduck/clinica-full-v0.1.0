"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { saveClinicalConsentAction } from "@/actions/clinical-ai";
import { clinicalConsentSchema } from "@/utils/validators/clinical-ai";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { ClinicalWorkspaceView } from "@/types/clinical-ai";
import { WorkspaceFeedbackMessage, type WorkspaceFeedback } from "./workspace-feedback";

export function ClinicalConsentEditor({ patientId, consent, onRefresh, onDirtyChange }: { patientId: string; consent: ClinicalWorkspaceView["consent"]; onRefresh: () => Promise<ClinicalWorkspaceView | undefined>; onDirtyChange: (dirty: boolean) => void }) {
  const [transcriptAllowed, setTranscriptAllowed] = useState(consent.transcriptAllowed);
  const [aiAllowed, setAiAllowed] = useState(consent.aiAllowed);
  const [acknowledged, setAcknowledged] = useState(false);
  const [pending, start] = useTransition();
  const [feedback, setFeedback] = useState<WorkspaceFeedback>(null);
  const acknowledgment = useRef<HTMLInputElement>(null);
  const dirty = transcriptAllowed !== consent.transcriptAllowed || aiAllowed !== consent.aiAllowed;
  useEffect(() => { onDirtyChange(dirty); return () => onDirtyChange(false); }, [dirty, onDirtyChange]);
  function save() {
    const parsed = clinicalConsentSchema.safeParse({ transcriptAllowed, aiAllowed, acknowledged });
    if (!parsed.success) { setFeedback({ ok: false, message: parsed.error.issues[0]?.message ?? "Revise as permissões." }); acknowledgment.current?.focus(); return; }
    start(async () => {
      try {
        const result = await saveClinicalConsentAction(patientId, parsed.data);
        setFeedback(result); if (!result.ok) return;
        setAcknowledged(false); await onRefresh();
      } catch { setFeedback({ ok: false, message: "Não foi possível atualizar as permissões. Tente novamente." }); }
    });
  }
  const enabling = transcriptAllowed || aiAllowed;
  return <Card className="space-y-4 p-5">
    <div><h3 className="font-semibold">Permissões deste acompanhamento</h3><p className="mt-1 text-sm text-muted-foreground">São independentes do WhatsApp. Informe a pessoa atendida sobre armazenamento, finalidade e uso da OpenAI antes de ativar.</p></div>
    <label className="flex min-h-11 items-start gap-3 text-sm"><input className="mt-1 size-4 accent-primary" type="checkbox" checked={transcriptAllowed} disabled={pending} onChange={(event) => { setTranscriptAllowed(event.target.checked); if (!event.target.checked) setAiAllowed(false); }} />Permitir salvar transcrições das sessões deste paciente.</label>
    <label className="flex min-h-11 items-start gap-3 text-sm"><input className="mt-1 size-4 accent-primary" type="checkbox" checked={aiAllowed} disabled={pending || !transcriptAllowed} onChange={(event) => setAiAllowed(event.target.checked)} />Permitir enviar fontes deste acompanhamento à OpenAI para transcrição e rascunhos de síntese.</label>
    <label className="flex min-h-11 items-start gap-3 text-sm"><input ref={acknowledgment} className="mt-1 size-4 accent-primary" type="checkbox" checked={acknowledged} disabled={pending} onChange={(event) => setAcknowledged(event.target.checked)} />{enabling ? "Confirmo que informei a pessoa atendida e tenho autorização para as opções selecionadas e esta finalidade." : "Confirmo a desativação destas permissões. Novas gerações serão impedidas e pedidos pendentes serão cancelados."}</label>
    <p className="text-xs text-muted-foreground">Desativar não apaga o material já salvo. A exclusão das transcrições fica disponível por sessão.</p>
    <WorkspaceFeedbackMessage feedback={feedback} />
    <Button onClick={save} disabled={pending}>{pending ? "Salvando permissões…" : "Salvar permissões"}</Button>
  </Card>;
}
