"use client";

import { useRef, useState } from "react";
import { getClinicalSourceAction } from "@/actions/clinical-ai";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { ClinicalSourceRef } from "@/types/clinical-ai";
import { clinicalDate } from "./formatters";

export function SourceEvidence({ patientId, sources }: { patientId: string; sources: ClinicalSourceRef[] }) {
  const [source, setSource] = useState<ClinicalSourceRef | null>(null);
  const [text, setText] = useState("");
  const [title, setTitle] = useState("Fonte da síntese");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const sequence = useRef(0);
  async function read(item: ClinicalSourceRef) {
    const request = ++sequence.current;
    setSource(item); setTitle("Fonte da síntese"); setText(""); setError(""); setLoading(true);
    try {
      const result = await getClinicalSourceAction(patientId, item);
      if (request !== sequence.current) return;
      if (result.ok && result.data) { setText(result.data.text); setTitle(result.data.title); }
      else setError("Esta fonte não está disponível para leitura. Ela pode ter sido excluída ou ter o acesso revogado.");
    } catch { if (request === sequence.current) setError("Não foi possível abrir a fonte. Tente novamente."); }
    finally { if (request === sequence.current) setLoading(false); }
  }
  return <>
    <details className="rounded-md border p-3 text-sm"><summary className="min-h-8 cursor-pointer font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">Fontes utilizadas ({sources.length})</summary>
      <ul className="mt-2 space-y-2">{sources.map((item) => <li key={item.key} className="flex flex-wrap items-center gap-2 break-words">
        {item.type === "transcript" && <Button variant="outline" size="sm" onClick={() => { void read(item); }}>Transcrição · {clinicalDate(item.date)} · versão {item.version}</Button>}
        {item.type === "evolution" && <Button variant="outline" size="sm" onClick={() => { void read(item); }}>Registro profissional · {clinicalDate(item.date)}</Button>}
        {item.type === "reviewed_summary" && <Button variant="outline" size="sm" onClick={() => { void read(item); }}>Síntese revisada · {clinicalDate(item.date)}</Button>}
      </li>)}</ul>
      {sources.length === 0 && <p className="mt-2 text-muted-foreground">Nenhuma fonte registrada para esta versão.</p>}
    </details>
    <Dialog open={Boolean(source)} onOpenChange={(open) => { if (!open) { sequence.current += 1; setSource(null); } }}><DialogContent className="max-w-3xl"><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>Fonte vinculada a esta síntese · {clinicalDate(source?.date ?? null)}. Conteúdo somente para leitura.</DialogDescription></DialogHeader>
      <div role="status" aria-live="polite">{loading && <p>Carregando fonte…</p>}{error && <p className="text-destructive">{error}</p>}</div>
      {!loading && !error && <div className="max-h-[60dvh] overflow-y-auto whitespace-pre-wrap break-words rounded-md bg-muted/40 p-4 text-sm">{text}</div>}
    </DialogContent></Dialog>
  </>;
}
