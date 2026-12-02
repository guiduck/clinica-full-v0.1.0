"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { disableWhatsAppAssistantAction } from "@/actions/whatsapp-assistant";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AssistantPairingDialog } from "./pairing-dialog";
import { AssistantRecentJobs } from "./assistant-recent-jobs";
import type { AssistantSettingsView } from "./types";

export type { AssistantSettingsView } from "./types";

export function WhatsAppAssistantSettings({ state }: { state: AssistantSettingsView }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [notice, setNotice] = useState<{ ok: boolean; message: string } | null>(null);
  const linked = state.enabled && state.verified;
  const ready = state.twilioReady && state.aiReady;

  function disable() {
    setNotice(null);
    start(async () => {
      try {
        const result = await disableWhatsAppAssistantAction();
        setNotice({ ok: result.ok, message: result.message });
        if (result.ok) router.refresh();
      } catch { setNotice({ ok: false, message: "Não foi possível desativar o assistente agora. Tente novamente." }); }
    });
  }

  return <Card className="space-y-5 p-5 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3"><div className="max-w-2xl"><h2 className="font-semibold">Seu assistente no WhatsApp</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">Cadastre pacientes e registre receitas ou despesas por texto ou áudio. O assistente prepara um resumo e só salva depois da sua confirmação.</p></div>{linked && <Badge tone="success">Número verificado</Badge>}{!linked && ready && <Badge tone="muted">Vínculo necessário</Badge>}</div>
    {!linked && <p className="text-sm leading-6">Para começar, confirme seu WhatsApp pessoal uma vez. Vamos guiar você pelo número, pela mensagem de verificação e pela confirmação do vínculo.</p>}
    {ready && !linked && <p className="text-xs leading-5 text-muted-foreground">Serviço preparado para iniciar o vínculo. A conexão será confirmada ao receber sua mensagem.</p>}
    {!ready && !linked && <Alert><AlertTitle>Ativação temporariamente indisponível</AlertTitle><AlertDescription>A configuração do serviço precisa ser concluída pelo responsável pelo aplicativo. Nenhum vínculo foi criado.</AlertDescription></Alert>}
    {linked && <div className="space-y-3"><p className="break-all text-sm font-medium">Número vinculado: {state.phone?.replace("whatsapp:", "")}</p><p className="text-sm leading-6 text-muted-foreground">Envie MENU na conversa do assistente. Escolha 1 para paciente, 2 para receita ou 3 para despesa. Áudios: até 2 minutos e 10 MB. Para salvar, digite CONFIRMAR seguido do código do resumo. CANCELAR descarta o rascunho.</p><Button variant="outline" disabled={pending} onClick={disable}>{pending ? "Desativando…" : "Desativar e desvincular"}</Button></div>}
    <AssistantPairingDialog state={state} />
    {notice && <Alert variant={notice.ok ? "success" : "destructive"}><AlertTitle>{notice.ok ? "Assistente atualizado" : "Não foi possível atualizar"}</AlertTitle><AlertDescription>{notice.message}</AlertDescription></Alert>}
    <p className="text-xs leading-5 text-muted-foreground">Não envie conteúdo de sessões ou dados clínicos. O assistente responde após uma mensagem sua, dentro da janela de atendimento do WhatsApp.</p>
    <AssistantRecentJobs jobs={state.jobs} />
  </Card>;
}
