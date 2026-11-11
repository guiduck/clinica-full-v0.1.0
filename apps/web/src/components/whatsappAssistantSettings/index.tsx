"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { pairWhatsAppAssistantAction, disableWhatsAppAssistantAction } from "@/actions/whatsapp-assistant";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { maskPhone } from "@/utils/masks";
import { ASSISTANT_JOB_LABELS } from "@/constants/whatsapp-assistant";

export type AssistantSettingsView = { enabled: boolean; phone: string | null; verified: boolean; jobs: { id: string; status: string; direction: string; createdAt: string; resultId: string | null }[]; twilioReady: boolean; aiReady: boolean };
export function WhatsAppAssistantSettings({ state }: { state: AssistantSettingsView }) {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  const [pairing, setPairing] = useState<{ sender: string; message: string } | null>(null);
  return <Card className="space-y-4 p-5"><div><h2 className="font-semibold">Seu assistente no WhatsApp</h2><p className="mt-1 text-sm text-muted-foreground">Cadastre pacientes ou registre receitas e despesas por texto ou áudio. Revise o resumo e confirme antes de salvar.</p></div>
    <p className="text-sm">Twilio: {state.twilioReady ? "configurada" : "configuração pendente"} · IA: {state.aiReady ? "configurada" : "configuração pendente"}</p>
    {state.enabled && <p className="text-sm font-medium text-success">Número vinculado: {state.phone?.replace("whatsapp:", "")}</p>}
    {!state.enabled && <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); start(async () => {
      try { const result = await pairWhatsAppAssistantAction(form); setMessage(result.message); if (result.ok) setPairing(result.pairing); router.refresh(); } catch { setMessage("Não foi possível gerar o vínculo. Tente novamente."); }
    }); }}>
      <div className="space-y-2"><Label htmlFor="assistant-phone">Seu WhatsApp pessoal com DDD</Label><Input id="assistant-phone" name="phone" inputMode="tel" autoComplete="tel-national" placeholder="(11) 99999-9999" value={phone} onChange={(event) => setPhone(maskPhone(event.target.value))} required disabled={pending} /></div>
      <label className="flex items-start gap-3 text-sm leading-6"><input name="consent" value="yes" type="checkbox" required className="mt-1 size-5 shrink-0 accent-primary" /><span>Quero ativar o assistente e autorizo o processamento das mensagens e áudios enviados por mim pela Twilio/WhatsApp e OpenAI para transcrição e organização de dados administrativos. Vou revisar cada operação. Li os <Link href="/termos" target="_blank" className="underline">termos</Link> e a <Link href="/privacidade" target="_blank" className="underline">política de privacidade</Link>.</span></label>
      <Button type="submit" disabled={pending || !state.twilioReady || !state.aiReady}>{pending ? "Preparando…" : "Vincular meu WhatsApp"}</Button>
    </form>}
    {pairing && !state.enabled && <div className="space-y-3 rounded-lg border bg-muted/40 p-4"><p className="text-sm">No número informado, envie a mensagem abaixo ao número {pairing.sender.replace("whatsapp:", "")}. O código expira em 10 minutos.</p><code className="block break-all text-sm">{pairing.message}</code><div className="flex flex-wrap gap-2"><Button asChild variant="outline"><a target="_blank" rel="noreferrer" href={`https://wa.me/${pairing.sender.replace(/\D/g, "")}?text=${encodeURIComponent(pairing.message)}`}>Abrir WhatsApp para vincular</a></Button><Button variant="ghost" onClick={() => router.refresh()}>Verificar vínculo</Button></div></div>}
    {state.enabled && <div className="space-y-3"><p className="text-sm">Envie MENU para começar. Escolha 1 para paciente, 2 para receita ou 3 para despesa. Áudios: até 2 minutos e 10 MB. Para salvar, digite CONFIRMAR seguido do código mostrado no resumo. CANCELAR descarta.</p><Button variant="outline" disabled={pending} onClick={() => start(async () => { try { const result = await disableWhatsAppAssistantAction(); setMessage(result.message); setPairing(null); router.refresh(); } catch { setMessage("Não foi possível desativar. Tente novamente."); } })}>Desativar e desvincular</Button></div>}
    <p className="text-xs text-muted-foreground">Não envie conteúdo de sessões. O assistente responde após uma mensagem sua, dentro da janela de atendimento do WhatsApp. Não inicia conversas sem modelo aprovado.</p>
    {message && <p role="status" className="text-sm">{message}</p>}
    {state.jobs.length > 0 && <details><summary className="cursor-pointer text-sm font-medium">Processamentos recentes</summary><ul className="mt-3 divide-y text-xs">{state.jobs.map((job) => <li key={job.id} className="flex flex-wrap justify-between gap-2 py-2"><span>{new Date(job.createdAt).toLocaleString("pt-BR")} · {job.direction === "inbound" ? "Recebida" : "Resposta"}</span><span>{ASSISTANT_JOB_LABELS[job.status] ?? "Em verificação"}{job.resultId && " · registro salvo"}</span></li>)}</ul><p className="mt-2 text-xs text-muted-foreground">Processado não comprova entrega ao telefone. Se uma resposta tiver entrega incerta, envie MENU para retomar. Não repita o cadastro sem conferir os registros no aplicativo.</p></details>}
  </Card>;
}
