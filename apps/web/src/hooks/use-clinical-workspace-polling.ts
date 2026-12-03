"use client";

import { useEffect, useRef } from "react";
import { getClinicalWorkspaceAction } from "@/actions/clinical-ai";
import type { ClinicalWorkspaceView } from "@/types/clinical-ai";

export function useClinicalWorkspacePolling(input: { patientId: string; appointmentId?: string; active: boolean; onUpdate: (view: ClinicalWorkspaceView) => void; onError: (message: string) => void }) {
  const callbacks = useRef({ onUpdate: input.onUpdate, onError: input.onError });
  useEffect(() => { callbacks.current = { onUpdate: input.onUpdate, onError: input.onError }; }, [input.onUpdate, input.onError]);
  useEffect(() => {
    if (!input.active) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      let delay = 5000;
      try {
        const result = await getClinicalWorkspaceAction(input.patientId, input.appointmentId || undefined);
        if (!alive) return;
        if (result.ok && result.data) callbacks.current.onUpdate(result.data);
        else { callbacks.current.onError("Não foi possível atualizar o processamento. O texto em edição foi preservado."); delay = 15_000; }
      } catch {
        if (alive) callbacks.current.onError("Não foi possível atualizar o processamento. O texto em edição foi preservado.");
        delay = 15_000;
      }
      if (alive) timer = setTimeout(() => { void poll(); }, delay);
    }
    timer = setTimeout(() => { void poll(); }, 5000);
    return () => { alive = false; clearTimeout(timer); };
  }, [input.patientId, input.appointmentId, input.active]);
}
