"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { CheckCircle2, Copy, ExternalLink, MessageCircle, ShieldCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { maskPhone } from "@/utils/masks";
import { PairingStepper } from "./pairing-stepper";
import { usePairingFlow } from "./use-pairing-flow";
import type { AssistantSettingsView } from "./types";

export function AssistantPairingDialog({ state }: { state: AssistantSettingsView }) {
  const flow = usePairingFlow();
  const linkedOnServer = state.enabled && state.verified;
  const complete = linkedOnServer || flow.confirmedPhone !== undefined;
  const ready = state.twilioReady && state.aiReady;
  const phone = flow.confirmedPhone ?? state.phone;
  const showIntro = !complete && flow.step === 1;
  const showPhone = !complete && flow.step === 2;
  const showSend = !complete && flow.step === 3 && flow.pairing;
  const expired = flow.expired;
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (flow.open) title.current?.focus();
  }, [flow.open, flow.step, complete]);

  return <Dialog open={flow.open} onOpenChange={flow.changeOpen}>
    {!linkedOnServer && <DialogTrigger asChild><Button disabled={!ready}><MessageCircle aria-hidden="true" className="size-4" />Vincular meu WhatsApp</Button></DialogTrigger>}
    <DialogContent className="max-w-xl" onInteractOutside={(event) => { if (flow.pending) event.preventDefault(); }} onEscapeKeyDown={(event) => { if (flow.pending) event.preventDefault(); }} showCloseButton={!flow.pending}>
      <DialogHeader className="pr-8"><DialogTitle ref={title} tabIndex={-1} className="outline-none">Vincular seu WhatsApp</DialogTitle><DialogDescription>Uma configuração inicial para usar o assistente com a sua conta. Você confirma a posse do seu número pelo próprio WhatsApp.</DialogDescription></DialogHeader>
      <PairingStepper step={flow.step} complete={complete} />
      <div aria-live="polite" aria-atomic="true" className="sr-only">{complete ? "Vínculo confirmado" : `Etapa ${flow.step} de 3`}</div>
      {showIntro && <div className="space-y-5">
        <div className="flex gap-3"><ShieldCheck aria-hidden="true" className="mt-1 size-6 shrink-0 text-primary" /><div><h3 className="font-semibold">Seu número precisa ser confirmado</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">Para proteger seus cadastros, o assistente só aceita comandos de um WhatsApp verificado. Cada profissional faz este vínculo na primeira ativação e quando troca de número. Seus pacientes não precisam realizar esta etapa.</p></div></div>
        <ol className="list-decimal space-y-3 pl-5 text-sm leading-6"><li>Informe seu WhatsApp pessoal com DDD.</li><li>Abra o WhatsApp e envie a mensagem de confirmação ao número do assistente. Não basta abrir a conversa: é preciso tocar em enviar.</li><li>Volte aqui e confira o vínculo. Depois, envie MENU para cadastrar pacientes, receitas ou despesas.</li></ol>
        <p className="rounded-lg bg-muted/50 p-3 text-sm leading-6">Você poderá enviar dados por texto ou áudio. Nenhum cadastro ou lançamento é salvo sem revisar o resumo e digitar o código de confirmação.</p>
        <div className="flex justify-end"><Button onClick={() => flow.changeStep(2)}>Continuar</Button></div>
      </div>}
      {showPhone && <form className="space-y-5" noValidate onSubmit={(event) => { event.preventDefault(); flow.generateCode(); }}>
        <div className="space-y-2"><Label htmlFor="assistant-phone">Seu WhatsApp pessoal com DDD</Label><Input id="assistant-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(11) 99999-9999" value={flow.phone} onChange={(event) => flow.setPhone(maskPhone(event.target.value))} aria-invalid={Boolean(flow.phoneError)} aria-describedby="assistant-phone-help assistant-phone-error" disabled={flow.pending} /><p id="assistant-phone-help" className="text-xs leading-5 text-muted-foreground">Use o número pelo qual você enviará comandos, sem o código do país (+55). Não informe o número do assistente nem o de um paciente.</p><p id="assistant-phone-error" role="status" className="text-sm text-destructive">{flow.phoneError}</p></div>
        <div className="flex items-start gap-3"><Checkbox id="assistant-consent" name="consent" checked={flow.consent} onCheckedChange={(value) => flow.setConsent(value === true)} disabled={flow.pending} aria-describedby="assistant-consent-links" /><div className="space-y-2"><Label htmlFor="assistant-consent" className="font-normal leading-6">Quero ativar o assistente e autorizo o processamento das mensagens e áudios que eu enviar pela Twilio/WhatsApp e OpenAI para transcrição e organização de dados administrativos. Vou revisar cada operação.</Label><p id="assistant-consent-links" className="text-sm leading-6 text-muted-foreground">Li os <Link href="/termos" target="_blank" rel="noreferrer" className="font-medium text-primary underline underline-offset-4">termos de uso</Link> e a <Link href="/privacidade" target="_blank" rel="noreferrer" className="font-medium text-primary underline underline-offset-4">política de privacidade</Link>.</p></div></div>
        {flow.pairing && <p className="text-sm text-muted-foreground">Gerar outro código invalida o anterior. Envie somente a mensagem mais recente.</p>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between"><Button type="button" variant="outline" disabled={flow.pending} onClick={() => flow.changeStep(1)}>Voltar</Button><Button type="submit" disabled={flow.pending || !ready}>{flow.pending ? "Preparando código…" : "Gerar mensagem de confirmação"}</Button></div>
      </form>}
      {showSend && flow.pairing && <div className="space-y-5">
        <div><h3 className="font-semibold">Envie esta mensagem pelo seu WhatsApp</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">Use o número {flow.phone}. O destinatário é o assistente: <span className="font-semibold text-foreground">{flow.pairing.sender.replace("whatsapp:", "")}</span>.</p></div>
        <p className="text-sm leading-6 text-muted-foreground">O destino já inclui o código internacional. Se aparecer com +1 e um código de área entre parênteses, é o mesmo número. Não acrescente +55, zero ou código de operadora; envie pelo WhatsApp.</p>
        <div className="space-y-3 rounded-lg border bg-muted/40 p-4"><code className="block select-all break-all text-sm">{flow.pairing.message}</code><p className="text-xs leading-5 text-muted-foreground">O código expira em 10 minutos após ser gerado.{flow.pairing.expiresAt && ` Válido até ${new Date(flow.pairing.expiresAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}.`} Se expirar, gere outro código.</p>{expired && <p className="text-sm font-medium text-destructive">Este código expirou. Verifique se o vínculo já foi concluído ou volte e gere outro código.</p>}<div className="flex flex-col gap-2 sm:flex-row">{!expired && <Button asChild><a href={`https://wa.me/${flow.pairing.sender.replace(/\D/g, "")}?text=${encodeURIComponent(flow.pairing.message)}`} target="_blank" rel="noreferrer"><ExternalLink aria-hidden="true" className="size-4" />Abrir WhatsApp e enviar</a></Button>}<Button variant="outline" disabled={expired} onClick={() => void flow.copyMessage()}><Copy aria-hidden="true" className="size-4" />{flow.copied ? "Mensagem copiada" : "Copiar mensagem"}</Button></div></div>
        <p className="text-sm leading-6">Depois de enviar, volte a esta janela e clique em verificar. A ativação só termina quando o aplicativo receber a mensagem do número informado.</p>
        <p className="text-xs leading-5 text-muted-foreground">Fechar esta janela não desativa sua conta. Se recarregar a página e ainda não estiver vinculado, inicie novamente para gerar outro código.</p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between"><Button variant="outline" disabled={flow.pending} onClick={() => flow.changeStep(2)}>Alterar número ou código</Button><Button disabled={flow.pending} onClick={flow.verifyBinding}>{flow.pending ? "Verificando…" : "Já enviei, verificar vínculo"}</Button></div>
        <details className="text-sm"><summary className="cursor-pointer py-2 font-medium text-primary">Enviei e ainda não vinculou</summary><p className="mt-2 leading-6 text-muted-foreground">Confira se enviou pelo número informado e se o código tem menos de 10 minutos. Aguarde alguns instantes e verifique novamente. Se continuar, informe o horário da tentativa ao suporte. Não compartilhe o código com terceiros.</p></details>
      </div>}
      {complete && <div className="space-y-5"><Alert variant="success"><AlertTitle className="flex items-center gap-2"><CheckCircle2 aria-hidden="true" className="size-4" />WhatsApp vinculado</AlertTitle><AlertDescription>A posse do número {phone?.replace("whatsapp:", "")} foi confirmada pelo aplicativo.</AlertDescription></Alert><p className="text-sm leading-6">Envie <strong>MENU</strong> na conversa com o assistente. Escolha 1 para paciente, 2 para receita ou 3 para despesa. Envie os dados por texto ou áudio e confira o resumo antes de confirmar.</p><div className="flex justify-end"><Button onClick={() => flow.changeOpen(false)}>Concluir</Button></div></div>}
      {flow.notice && <Alert variant={flow.notice.kind === "error" ? "destructive" : "default"}><AlertTitle>{flow.notice.kind === "error" ? "Não foi possível concluir esta etapa" : "Aguardando sua mensagem"}</AlertTitle><AlertDescription>{flow.notice.message}</AlertDescription></Alert>}
    </DialogContent>
  </Dialog>;
}
