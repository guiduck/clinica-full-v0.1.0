"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { receiptPaymentsAction, generateReceiptAction } from "@/actions/documents";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function ReceiptDialog({ patientId }: { patientId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [payments, setPayments] = useState<Awaited<ReturnType<typeof receiptPaymentsAction>>>([]);
  const [selected, setSelected] = useState("");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  return <><Button variant="outline" disabled={pending} onClick={() => { setOpen(true); start(async () => {
    try { setPayments(await receiptPaymentsAction(patientId)); } catch { setMessage("Não foi possível buscar os pagamentos."); }
  }); }}>Gerar recibo de pagamento</Button><Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>Recibo de pagamento</DialogTitle><DialogDescription>Selecione uma receita efetivada. O recibo interno não substitui nota fiscal ou Receita Saúde.</DialogDescription></DialogHeader>
    <select aria-label="Pagamento efetivado" className="min-h-11 w-full rounded border bg-background p-2" value={selected} onChange={(event) => setSelected(event.target.value)} disabled={pending}><option value="">Selecione o pagamento</option>{payments.map((payment) => <option key={payment.id} value={payment.id}>{payment.description} — {(payment.valueCents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</option>)}</select>
    {!pending && payments.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma receita efetivada para este paciente.</p>}
    {message && <p role="status" className="text-sm">{message}</p>}
    <Button disabled={pending || !selected} onClick={() => start(async () => { try { const result = await generateReceiptAction(patientId, selected); setMessage(result.message); if (result.ok) router.refresh(); } catch { setMessage("Não foi possível gerar o recibo."); } })}>{pending ? "Processando…" : "Gerar e salvar PDF"}</Button>
  </DialogContent></Dialog></>;
}
