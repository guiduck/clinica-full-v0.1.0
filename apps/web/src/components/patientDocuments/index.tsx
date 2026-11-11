"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DiscardConfirmation } from "@/components/feedback/discard-confirmation";
import { useDiscardConfirmation } from "@/hooks/use-discard-confirmation";
import { formatBrazilianDate } from "@/utils/formatters";
import { patientDocumentTemplates } from "@/constants/patient-document-templates";
import { PatientDocumentLibrary } from "@/components/patientDocumentLibrary";
import { openPatientDocumentAction, savePatientDocumentAction, uploadPatientDocumentAction } from "@/actions/documents";
import type { PatientDocumentView } from "@/types/documents";
import { documentDraftSchema, documentFileSchema } from "@/utils/validators/patient-document";
import { DocumentEditor, type DocumentDraft } from "./document-editor";
import { ReceiptDialog } from "./receipt-dialog";

export function PatientDocuments({ patientName, patientId, documents = [], storageReady = false, onDirtyChange }: {
  patientName: string; patientId?: string; documents?: readonly PatientDocumentView[]; storageReady?: boolean; onDirtyChange?: (dirty: boolean) => void;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<DocumentDraft | null>(null);
  const [downloadId, setDownloadId] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const discard = useDiscardConfirmation(draft !== null);
  useEffect(() => { onDirtyChange?.(draft !== null); return () => onDirtyChange?.(false); }, [draft, onDirtyChange]);
  const save = () => {
    if (!storageReady || !patientId) { setFeedback({ ok: false, message: "O armazenamento precisa ser configurado antes de salvar." }); return; }
    const parsed = documentDraftSchema.safeParse({ ...draft, patientId });
    if (!parsed.success) { setFeedback({ ok: false, message: parsed.error.issues[0]?.message ?? "Revise os dados." }); return; }
    start(async () => {
      try { const result = await savePatientDocumentAction(parsed.data); setFeedback(result); if (result.ok) { setDownloadId(result.documentId); setDraft(null); router.refresh(); } }
      catch { setFeedback({ ok: false, message: "Não foi possível salvar. Tente novamente." }); }
    });
  };
  return <div className="space-y-4">
    {!storageReady && <p className="rounded-lg border p-3 text-sm text-muted-foreground">O armazenamento de arquivos ainda precisa ser configurado pelo administrador. Os modelos podem ser editados e revisados.</p>}
    {feedback && <p role="status" className={feedback.ok ? "text-sm text-success" : "text-sm text-destructive"}>{feedback.message}</p>}
    {downloadId && <Button variant="outline" asChild><a href={`/api/patient-documents/${downloadId}`} target="_blank" rel="noreferrer">Baixar PDF salvo</a></Button>}
    <Card className="p-5"><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">Modelos rápidos</h2>{patientId && storageReady && <ReceiptDialog patientId={patientId} />}</div>
      <p className="mb-4 text-xs text-muted-foreground">Minutas iniciais. Revise dados, finalidade, habilitação e campos entre colchetes antes de emitir.</p>
      <p className="mb-4 text-xs text-muted-foreground">A assinatura do paciente não substitui a assinatura profissional. Para emitir documentos psicológicos digitais, use a certificação exigida para sua finalidade. PDFs enviados são preservados sem alterações.</p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">{patientDocumentTemplates.map((template) => <button type="button" key={template.key} disabled={pending} onClick={() => { setFeedback(null); setDraft({ title: template.label, content: template.createContent({ patientName, date: formatBrazilianDate(new Date()) }) }); }} className="min-h-28 rounded-lg border bg-card p-4 text-left transition-colors hover:border-primary/40 hover:bg-interaction-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"><FileText className="mb-2 size-5 text-primary" /><p className="text-sm font-medium">{template.label}</p><p className="mt-1 text-xs text-muted-foreground">{template.description}</p></button>)}</div>
    </Card>
    <Card className="p-5"><h2 className="mb-3 font-semibold">Upload</h2><div className="rounded-lg border border-dashed p-6 text-center"><Upload className="mx-auto size-7 text-muted-foreground" /><p className="mt-2 text-sm">PDF, JPG ou PNG · até 10 MB</p><input ref={fileRef} className="sr-only" type="file" accept=".pdf,.jpg,.jpeg,.png" aria-label="Arquivo do paciente" disabled={pending || !storageReady} onChange={(event) => {
      const file = event.target.files?.[0]; event.target.value = ""; if (!file || !patientId) return;
      const parsed = documentFileSchema.safeParse({ size: file.size, type: file.type });
      if (!parsed.success) { setFeedback({ ok: false, message: parsed.error.issues[0]?.message ?? "Arquivo inválido." }); return; }
      start(async () => { const form = new FormData(); form.set("file", file); form.set("patientId", patientId); try { const result = await uploadPatientDocumentAction(form); setFeedback(result); if (result.ok) router.refresh(); } catch { setFeedback({ ok: false, message: "Não foi possível enviar o arquivo." }); } });
    }} /><Button className="mt-3" variant="outline" disabled={pending || !storageReady} onClick={() => fileRef.current?.click()}>Selecionar arquivo</Button></div></Card>
    <PatientDocumentLibrary documents={documents} onEdit={(id) => start(async () => { try { const result = await openPatientDocumentAction(id); if (result.ok) { setFeedback(null); setDraft(result.document); } else setFeedback(result); } catch { setFeedback({ ok: false, message: "Não foi possível abrir o documento." }); } })} />
    {draft && <DocumentEditor draft={draft} onChange={setDraft} pending={pending} error={feedback && !feedback.ok ? feedback.message : undefined} onClose={() => discard.requestDiscard(() => setDraft(null))} onSave={save} />}
    <DiscardConfirmation open={discard.open} onCancel={discard.cancelDiscard} onConfirm={discard.confirmDiscard} />
  </div>;
}
