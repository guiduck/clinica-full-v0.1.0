"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SignatureCanvas } from "@/components/signatureCanvas";
import { SIGNATURE_CONSENT } from "@/constants/legal";
import { sendDocumentCodeAction, signPatientDocumentAction, verifyDocumentCodeAction } from "@/actions/document-signing";

export function DocumentSigning({ token, verified, signed, signerName, maskedEmail, title, version, originalHash }: {
  token: string; verified: boolean; signed: boolean; signerName?: string; maskedEmail: string; title: string; version: number; originalHash: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [signature, setSignature] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  const documentUrl = `/api/document-signing/${token}`;
  if (!verified) return <section className="space-y-5 rounded-xl border bg-card p-6">
    <h1 className="text-2xl font-bold">Assinar documento</h1>
    <p>Confirme sua identidade pelo código enviado a <strong>{maskedEmail}</strong> para acessar o documento.</p>
    <Button disabled={pending} onClick={() => start(async () => setFeedback(await sendDocumentCodeAction(token)))}>Enviar código por e-mail</Button>
    <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); start(async () => {
      const result = await verifyDocumentCodeAction(token, code); setFeedback(result); if (result.ok) router.refresh();
    }); }}>
      <Label htmlFor="signing-code">Código de 6 dígitos</Label>
      <Input id="signing-code" autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} />
      <Button disabled={pending || code.length !== 6} type="submit">Confirmar identidade</Button>
    </form>
    {feedback && <p role="status" className={feedback.ok ? "text-success" : "text-destructive"}>{feedback.message}</p>}
  </section>;
  return <section className="space-y-6 rounded-xl border bg-card p-4 sm:p-7">
    <header><p className="text-sm text-muted-foreground">Versão {version} · assinatura eletrônica simples</p><h1 className="mt-1 text-2xl font-bold">{title}</h1></header>
    <p className="text-sm">Leia o documento completo antes de confirmar. {signed && "A assinatura já foi concluída."}</p>
    <iframe title="PDF do documento para leitura" src={`${documentUrl}?inline=1&version=${signed ? "signed" : "original"}#view=FitH&navpanes=0`} className="h-[60vh] min-h-80 w-full rounded-lg border" />
    <Button variant="outline" asChild><a href={documentUrl} target="_blank" rel="noopener noreferrer">Abrir e baixar {signed ? "cópia assinada" : "PDF completo"}</a></Button>
    <p className="break-all text-xs text-muted-foreground">SHA-256 do original: {originalHash}</p>
    {!signed && <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); start(async () => {
      const result = await signPatientDocumentAction(token, { signerName: name, accepted, signature }); setFeedback(result);
      if (result.ok) setSignature(null);
      router.refresh();
    }); }}>
      <div className="space-y-2"><Label htmlFor="signer-name">Seu nome completo, como no cadastro: {signerName}</Label><Input id="signer-name" autoComplete="name" maxLength={160} value={name} onChange={(event) => setName(event.target.value)} required disabled={pending} /></div>
      <SignatureCanvas onChange={setSignature} disabled={pending} />
      <label className="flex items-start gap-3 rounded-lg bg-muted/50 p-4 text-sm leading-relaxed"><input type="checkbox" className="mt-1 size-5 shrink-0 accent-primary" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} disabled={pending} required /><span>{SIGNATURE_CONSENT} <a className="underline" href="/termos" target="_blank" rel="noreferrer">Termos de uso</a> e <a className="underline" href="/privacidade" target="_blank" rel="noreferrer">Privacidade</a>.</span></label>
      <Button disabled={pending || !signature || !accepted || name.trim().length < 2} type="submit">{pending ? "Aplicando assinatura…" : "Concordar e assinar documento"}</Button>
    </form>}
    {feedback && <p role="status" className={feedback.ok ? "text-success" : "text-destructive"}>{feedback.message}</p>}
  </section>;
}
