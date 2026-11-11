"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export type DocumentDraft = { title: string; content: string; previousDocumentId?: string };

export function DocumentEditor({ draft, onChange, onClose, onSave, pending, error }: {
  draft: DocumentDraft; onChange: (draft: DocumentDraft) => void; onClose: () => void;
  onSave: () => void; pending: boolean; error?: string;
}) {
  const [preview, setPreview] = useState(false);
  return <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}><DialogContent className="flex max-h-[90vh] max-w-3xl flex-col overflow-hidden p-0">
    <DialogHeader className="border-b px-6 pb-4 pt-6"><DialogTitle>Editar documento</DialogTitle><DialogDescription>Salvar gera um PDF imutável. Alterações em documentos existentes criam uma nova versão, sem transferir assinaturas.</DialogDescription></DialogHeader>
    <div className="space-y-4 overflow-y-auto px-6 py-4">
      <Input aria-label="Título do documento" value={draft.title} maxLength={160} disabled={pending} onChange={(event) => onChange({ ...draft, title: event.target.value })} />
      <Button type="button" variant="outline" size="sm" onClick={() => setPreview(!preview)}>{preview ? "Editar texto" : "Pré-visualizar"}</Button>
      {preview && <article className="min-h-96 rounded border bg-white p-6 text-slate-900 sm:p-10"><h3 className="mb-6 text-lg font-bold">{draft.title}</h3><p className="whitespace-pre-wrap text-sm leading-7">{draft.content}</p></article>}
      {!preview && <Textarea aria-label="Conteúdo do documento" className="min-h-96" value={draft.content} maxLength={50_000} disabled={pending} onChange={(event) => onChange({ ...draft, content: event.target.value })} />}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
    <DialogFooter className="border-t px-6 py-4"><Button variant="outline" disabled={pending} onClick={onClose}>Cancelar</Button><Button disabled={pending} onClick={onSave}>{pending ? "Salvando…" : "Salvar PDF"}</Button></DialogFooter>
  </DialogContent></Dialog>;
}
