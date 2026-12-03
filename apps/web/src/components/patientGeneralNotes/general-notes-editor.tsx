"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";
import { Save } from "lucide-react";
import { savePatientGeneralNotesAction } from "@/actions/patient-general-notes";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { patientGeneralNotesSchema } from "@/utils/validators/patient-general-notes";
import type { PatientGeneralNotesProps } from "./index";

type Feedback = { ok: boolean; message: string } | null;

export function GeneralNotesEditor({ patientId, initialValue, onDirtyChange }: PatientGeneralNotesProps) {
  const [draft, setDraft] = useState({ chiefComplaint: initialValue.chiefComplaint, notes: initialValue.notes });
  const [saved, setSaved] = useState(initialValue);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [pending, start] = useTransition();
  const dirty = draft.chiefComplaint !== saved.chiefComplaint || draft.notes !== saved.notes;
  const complaintId = `patient-${patientId}-chief-complaint`;
  const notesId = `patient-${patientId}-internal-notes`;

  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !dirty) return;
    const parsed = patientGeneralNotesSchema.safeParse({ ...draft, revision: saved.revision });
    if (!parsed.success) { setFeedback({ ok: false, message: parsed.error.issues[0]?.message ?? "Revise os campos." }); return; }
    setFeedback(null);
    start(async () => {
      try {
        const result = await savePatientGeneralNotesAction(patientId, parsed.data);
        setFeedback(result);
        if (!result.ok) return;
        setSaved(result.data);
        setDraft({ chiefComplaint: result.data.chiefComplaint, notes: result.data.notes });
      } catch { setFeedback({ ok: false, message: "Não foi possível salvar agora. Suas alterações continuam nesta tela." }); }
    });
  }

  return <section aria-labelledby={`patient-${patientId}-notes-title`}>
    <form onSubmit={save} aria-busy={pending}>
      <Card className="space-y-5 p-6">
        <header className="flex flex-wrap items-start justify-between gap-3"><div><h2 id={`patient-${patientId}-notes-title`} className="font-semibold">Queixa principal e notas internas</h2><p className="mt-1 text-sm text-muted-foreground">Registro privado do paciente. Salve para manter suas alterações.</p></div><Button type="submit" disabled={pending || !dirty}><Save aria-hidden="true" className="size-4" />{pending ? "Salvando…" : "Salvar queixa e notas"}</Button></header>
        {feedback && <Alert variant={feedback.ok ? "success" : "destructive"}><AlertTitle>{feedback.ok ? "Dados salvos" : "Não foi possível salvar"}</AlertTitle><AlertDescription>{feedback.message}</AlertDescription></Alert>}
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-2"><Label htmlFor={complaintId}>Queixa principal</Label><Textarea id={complaintId} value={draft.chiefComplaint} onChange={(event) => setDraft((current) => ({ ...current, chiefComplaint: event.target.value }))} placeholder="Motivo da busca informado pelo paciente…" maxLength={10_000} disabled={pending} aria-describedby={`${complaintId}-count`} className="min-h-36" /><p id={`${complaintId}-count`} className="text-xs tabular-nums text-muted-foreground">{draft.chiefComplaint.length.toLocaleString("pt-BR")} / 10.000 caracteres</p></div>
          <div className="space-y-2"><Label htmlFor={notesId}>Notas internas</Label><Textarea id={notesId} value={draft.notes} onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))} placeholder="Observações do profissional…" maxLength={10_000} disabled={pending} aria-describedby={`${notesId}-count`} className="min-h-36" /><p id={`${notesId}-count`} className="text-xs tabular-nums text-muted-foreground">{draft.notes.length.toLocaleString("pt-BR")} / 10.000 caracteres</p></div>
        </div>
        <p role="status" className="text-xs text-muted-foreground">{dirty ? "Alterações não salvas" : "Sem alterações pendentes"}</p>
      </Card>
    </form>
  </section>;
}
