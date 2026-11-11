"use client";

import * as React from "react";
import { Download, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISSED_KEY = "clinica-full:pwa-install-dismissed:v1";

export function PwaInstallPrompt() {
  const [installPrompt, setInstallPrompt] = React.useState<InstallPromptEvent | null>(null);
  const [showIosHelp, setShowIosHelp] = React.useState(false);
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js").catch(() => undefined);

    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    let dismissed = false;
    try {
      dismissed = window.localStorage.getItem(DISMISSED_KEY) === "true";
    } catch {
      dismissed = false;
    }
    if (standalone || dismissed) return;

    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
      setVisible(true);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    if (isIos) {
      setShowIosHelp(true);
      setVisible(true);
    }
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  const dismiss = () => {
    try {
      window.localStorage.setItem(DISMISSED_KEY, "true");
    } catch {
      // The prompt can still be dismissed for this session when storage is blocked.
    }
    setVisible(false);
  };

  const install = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") setVisible(false);
    setInstallPrompt(null);
  };

  if (!visible) return null;

  return (
    <aside aria-label="Instalar Clínica Full" className="fixed bottom-4 left-4 right-4 z-[80] mx-auto max-w-lg rounded-xl border bg-card p-4 shadow-elevated sm:left-auto sm:right-4">
      <button type="button" onClick={dismiss} aria-label="Fechar aviso de instalação" className="absolute right-3 top-3 rounded-md p-1 text-muted-foreground hover:bg-muted">
        <X className="size-4" />
      </button>
      <div className="flex gap-3 pr-8">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
          {showIosHelp && !installPrompt ? <Share2 className="size-5" /> : <Download className="size-5" />}
        </span>
        <div className="space-y-1">
          <p className="font-semibold">Instale a Clínica Full</p>
          <p className="text-sm text-muted-foreground">
            {showIosHelp && !installPrompt
              ? "No Safari, toque em Compartilhar e depois em Adicionar à Tela de Início."
              : "Acesse agenda e pacientes em uma janela própria, direto da tela inicial."}
          </p>
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={dismiss}>Agora não</Button>
        {installPrompt && <Button type="button" size="sm" onClick={install}>Instalar app</Button>}
      </div>
    </aside>
  );
}
