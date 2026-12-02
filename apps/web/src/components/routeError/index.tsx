"use client";

import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const reference = error.digest && /^[a-zA-Z0-9-]{1,64}$/.test(error.digest) ? error.digest : null;
  return <Card className="mx-auto w-full max-w-xl space-y-5 p-6">
    <Alert variant="destructive">
      <AlertTitle className="flex items-center gap-2"><AlertCircle aria-hidden="true" className="size-4" />Não foi possível carregar esta página</AlertTitle>
      <AlertDescription>Ocorreu uma falha ao consultar os dados. Tente novamente. Se continuar, informe a página e o horário ao suporte.</AlertDescription>
    </Alert>
    {reference && <p className="break-all text-sm text-muted-foreground">Referência do erro: {reference}</p>}
    <div className="flex flex-wrap gap-3">
      <Button onClick={reset}>Tentar novamente</Button>
      <Button asChild variant="outline"><Link href="/dashboard">Voltar ao painel</Link></Button>
    </div>
  </Card>;
}
