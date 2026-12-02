"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LogOut, RefreshCw } from "lucide-react";
import { refreshAdminHealthAction } from "@/actions/admin";
import { logoutFromClient } from "@/actions/auth";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { AdminDashboardView } from "@/types/admin";
import { AiUsage } from "./ai-usage";
import { QueueSummary } from "./queue-summary";
import { ServiceHealth } from "./service-health";

export function AdminDashboard({ view }: { view: AdminDashboardView }) {
  const router = useRouter();
  const search = useSearchParams();
  const [pending, start] = useTransition();
  const [signingOut, startSignOut] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string; title?: string } | null>(null);
  function refresh() {
    setFeedback(null);
    start(async () => {
      try {
        const result = await refreshAdminHealthAction();
        setFeedback(result);
        if (result.ok) router.refresh();
      } catch { setFeedback({ ok: false, message: "Não foi possível atualizar as verificações. Tente novamente." }); }
    });
  }
  function signOut() {
    setFeedback(null);
    startSignOut(async () => {
      try {
        const result = await logoutFromClient();
        if (!result.ok) { setFeedback({ ok: false, title: "Não foi possível sair", message: "Tente novamente para encerrar sua sessão." }); return; }
        router.replace("/admin/login"); router.refresh();
      } catch { setFeedback({ ok: false, title: "Não foi possível sair", message: "Não foi possível encerrar a sessão agora. Tente novamente." }); }
    });
  }
  return <main className="mx-auto min-h-screen w-full min-w-0 max-w-[1440px] space-y-8 px-4 py-6 sm:px-6 lg:px-8">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-primary">Clínica Full · acesso administrativo</p><h1 className="text-3xl font-bold">Administração</h1><p className="mt-2 max-w-2xl text-sm text-muted-foreground">Disponibilidade dos serviços, processamento e uso de inteligência artificial.</p></div>
      <div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link href="/dashboard">Voltar ao aplicativo</Link></Button><Button onClick={refresh} disabled={pending || signingOut}><RefreshCw aria-hidden="true" className={`size-4 ${pending ? "animate-spin" : ""}`} />{pending ? "Verificando…" : "Atualizar verificações"}</Button><Button variant="ghost" onClick={signOut} disabled={pending || signingOut}><LogOut aria-hidden="true" className="size-4" />{signingOut ? "Saindo…" : "Sair"}</Button></div>
    </header>
    {feedback && <Alert variant={feedback.ok ? "success" : "destructive"}><AlertTitle>{feedback.title || (feedback.ok ? "Verificações atualizadas" : "Não foi possível atualizar")}</AlertTitle><AlertDescription>{feedback.message}</AlertDescription></Alert>}
    {view.notices.length > 0 && <section aria-label="Pendências administrativas" className="grid gap-3 lg:grid-cols-2">{view.notices.map((notice) => <Alert key={notice.key}><AlertTitle>{notice.title}</AlertTitle><AlertDescription>{notice.message}</AlertDescription></Alert>)}</section>}
    <ServiceHealth health={view.health} />
    <QueueSummary queue={view.health.queue} />
    <AiUsage usage={view.ai} search={search.toString()} />
  </main>;
}
