"use client";

import * as React from "react";
import Image from "next/image";
import { Image as ImageIcon, Upload } from "lucide-react";
import { uploadWatermarkAction } from "@/actions/documents";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { WatermarkView } from "@/types/documents";
import { watermarkFileSchema } from "@/utils/validators/patient-document";

export function WatermarkSettings({ initialWatermark, storageReady }: {
  initialWatermark: WatermarkView;
  storageReady: boolean;
}) {
  const [watermark, setWatermark] = React.useState(initialWatermark);
  const [feedback, setFeedback] = React.useState<{ ok: boolean; message: string } | null>(null);
  const [pending, startTransition] = React.useTransition();
  const input = React.useRef<HTMLInputElement>(null);

  const upload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!watermarkFileSchema.safeParse({ size: file.size, type: file.type }).success) {
      setFeedback({ ok: false, message: "Escolha PNG ou JPG com até 2 MB." });
      return;
    }
    startTransition(async () => {
      const form = new FormData();
      form.set("file", file);
      try {
        const result = await uploadWatermarkAction(form);
        setFeedback(result);
        if (result.ok) setWatermark({ updatedAt: result.updatedAt });
      } catch {
        setFeedback({ ok: false, message: "Não foi possível enviar a imagem. Tente novamente." });
      }
    });
  };

  return (
    <Card className="space-y-4 p-6">
      <div className="flex gap-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-soft text-primary"><ImageIcon className="size-5" /></span>
        <div>
          <h2 className="font-semibold">Marca d&apos;água</h2>
          <p className="text-sm text-muted-foreground">Aplicada ao cabeçalho dos próximos PDFs gerados. PNG com fundo transparente funciona melhor.</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative grid h-24 w-40 place-items-center rounded-md border bg-muted/30 text-xs text-muted-foreground">
          {!watermark && "Sem marca d’água"}
          {watermark && <Image unoptimized src={`/api/branding/watermark?v=${encodeURIComponent(watermark.updatedAt)}`} alt="Marca d’água do consultório" fill className="object-contain p-2" />}
        </div>
        <input ref={input} type="file" accept="image/png,image/jpeg" aria-label="Imagem da marca d’água" className="sr-only" onChange={upload} disabled={pending || !storageReady} />
        <Button type="button" variant="outline" disabled={pending || !storageReady} onClick={() => input.current?.click()}><Upload className="size-4" />{pending ? "Enviando..." : "Enviar imagem"}</Button>
      </div>
      <p className="text-xs text-muted-foreground">PNG ou JPG, até 2 MB. O envio salva a imagem automaticamente.</p>
      {!storageReady && <p role="status" className="text-sm text-muted-foreground">O armazenamento ainda precisa ser configurado pelo administrador.</p>}
      {feedback && <p role="status" className={feedback.ok ? "text-sm text-primary" : "text-sm text-destructive"}>{feedback.message}</p>}
    </Card>
  );
}
