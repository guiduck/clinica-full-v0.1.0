"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";

export function SignatureCanvas({ onChange, disabled = false }: { onChange: (value: string | null) => void; disabled?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [drawn, setDrawn] = useState(false);
  const point = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return { x: (event.clientX - bounds.left) * 900 / bounds.width, y: (event.clientY - bounds.top) * 270 / bounds.height };
  };
  return <div className="space-y-2">
    <p className="text-sm font-medium" id="signature-label">Desenhe sua assinatura com o dedo, caneta ou mouse</p>
    <canvas ref={ref} width={900} height={270} aria-labelledby="signature-label" className="h-44 w-full touch-none rounded-lg border bg-white"
      onPointerDown={(event) => {
        if (disabled) return;
        const context = ref.current?.getContext("2d"); if (!context) return;
        const p = point(event); drawing.current = true; event.currentTarget.setPointerCapture(event.pointerId);
        context.beginPath(); context.moveTo(p.x, p.y); context.lineCap = "round"; context.lineJoin = "round"; context.strokeStyle = "#172f32"; context.lineWidth = 3;
      }}
      onPointerMove={(event) => {
        if (!drawing.current || disabled) return;
        const p = point(event); const context = ref.current?.getContext("2d");
        context?.lineTo(p.x, p.y); context?.stroke(); setDrawn(true);
      }}
      onPointerUp={() => { if (!drawing.current) return; drawing.current = false; onChange(ref.current?.toDataURL("image/png") ?? null); }}
      onPointerCancel={() => { drawing.current = false; onChange(ref.current?.toDataURL("image/png") ?? null); }} />
    <Button type="button" variant="ghost" size="sm" disabled={disabled || !drawn} onClick={() => {
      ref.current?.getContext("2d")?.clearRect(0, 0, 900, 270); setDrawn(false); onChange(null);
    }}>Apagar assinatura</Button>
    <p className="text-xs text-muted-foreground">Se não conseguir usar a área de desenho, peça ao profissional uma forma alternativa de assinatura.</p>
  </div>;
}
