"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, Download, FileText, Pencil, Link as LinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatBrazilianDate } from "@/utils/formatters";
import { archiveDocumentAction, requestSignatureAction, revokeSignatureAction } from "@/actions/documents";
import type { PatientDocumentView } from "@/types/documents";

export function PatientDocumentLibrary({ documents, onEdit }: { documents: readonly PatientDocumentView[]; onEdit?: (id: string) => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [feedback, setFeedback] = useState("");
  const [url, setUrl] = useState<string | null>(null);
  const [archiveId, setArchiveId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const visible = documents.filter((document) => showArchived || !document.archived);
  return <Card className="p-5">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Documentos do paciente</h2><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} />Mostrar arquivados</label></div>
    {feedback && <p role="status" className="my-3 text-sm">{feedback}</p>}
    {visible.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nenhum documento ainda.</p>}
    <ul className="divide-y">
      {visible.map((document) => <li key={document.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div className="flex min-w-0 items-center gap-3"><FileText className="size-5 shrink-0 text-primary" /><div className="min-w-0">
          <p className="break-words text-sm font-medium">{document.title}</p>
          <p className="text-xs text-muted-foreground">{formatBrazilianDate(new Date(document.createdAt))} · {Math.max(1, Math.round(document.sizeBytes / 1024))} KB · versão {document.version ?? 1}</p>
          {document.signed && <p className="mt-1 text-xs font-medium text-success">Assinado pelo paciente</p>}
          {document.awaitingSignature && <p className="mt-1 text-xs text-warning">Aguardando assinatura</p>}
          {document.archived && <p className="mt-1 text-xs text-muted-foreground">Arquivado · histórico preservado</p>}
        </div></div>
        <div className="flex flex-wrap items-center gap-2">
          {document.editable && !document.archived && <Button variant="ghost" size="sm" disabled={pending} onClick={() => onEdit?.(document.id)}><Pencil className="size-4" />Editar versão</Button>}
          {!document.signed && !document.archived && document.signable && document.contentType === "application/pdf" && <Button variant="outline" size="sm" disabled={pending} onClick={() => start(async () => {
            const result = await requestSignatureAction(document.id); setFeedback(result.message); if (result.ok) setUrl(result.url); router.refresh();
          })}><LinkIcon className="size-4" />{document.awaitingSignature ? "Renovar link" : "Solicitar assinatura"}</Button>}
          {document.awaitingSignature && <Button variant="ghost" size="sm" disabled={pending} onClick={() => start(async () => { setFeedback((await revokeSignatureAction(document.id)).message); router.refresh(); })}>Revogar link</Button>}
          <Button asChild variant="outline" size="sm"><a href={`/api/patient-documents/${document.id}`} target="_blank" rel="noopener noreferrer" aria-label={`Baixar ${document.title}`}><Download className="size-4" />{document.signed ? "PDF assinado" : "Baixar"}</a></Button>
          {document.signed && <Button asChild variant="ghost" size="sm"><a href={`/api/patient-documents/${document.id}?original=1`} target="_blank" rel="noopener noreferrer">Original</a></Button>}
          {document.signed && <Button asChild variant="ghost" size="sm"><a href={`/api/patient-documents/${document.id}/evidence`} target="_blank" rel="noopener noreferrer">Evidências</a></Button>}
          {!document.archived && <Button variant="ghost" size="icon" disabled={pending} aria-label={`Arquivar ${document.title}`} onClick={() => setArchiveId(document.id)}><Archive className="size-4" /></Button>}
        </div>
      </li>)}
    </ul>
    {documents.length >= 100 && <p className="text-xs text-muted-foreground">Exibindo os 100 arquivos mais recentes.</p>}
    <Dialog open={Boolean(url)} onOpenChange={(open) => { if (!open) setUrl(null); }}><DialogContent><DialogHeader><DialogTitle>Link privado de assinatura</DialogTitle><DialogDescription>Válido por 7 dias. Compartilhe apenas com o paciente. Renovar o link invalida o anterior.</DialogDescription></DialogHeader><input aria-label="Link para assinatura" readOnly value={url ?? ""} className="w-full rounded border p-3 text-sm" onFocus={(event) => event.currentTarget.select()} /><Button onClick={async () => { try { await navigator.clipboard.writeText(url ?? ""); setFeedback("Link copiado."); } catch { setFeedback("Selecione o link e copie manualmente."); } }}>Copiar link</Button><p className="text-xs text-muted-foreground">A identidade será confirmada por código no e-mail cadastrado do paciente.</p></DialogContent></Dialog>
    <Dialog open={Boolean(archiveId)} onOpenChange={(open) => { if (!open) setArchiveId(null); }}><DialogContent><DialogHeader><DialogTitle>Arquivar documento?</DialogTitle><DialogDescription>O arquivo e suas evidências serão preservados e continuarão acessíveis em Mostrar arquivados.</DialogDescription></DialogHeader><Button disabled={pending} onClick={() => start(async () => { if (!archiveId) return; setFeedback((await archiveDocumentAction(archiveId)).message); setArchiveId(null); router.refresh(); })}>Confirmar arquivamento</Button></DialogContent></Dialog>
  </Card>;
}
