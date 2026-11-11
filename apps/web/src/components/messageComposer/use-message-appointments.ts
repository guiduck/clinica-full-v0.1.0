"use client";

import { useEffect, useState } from "react";
import { getMessageAppointmentsAction } from "@/actions/messages";
import type { MessageAppointmentOption } from "@/types/messages";

export function useMessageAppointments(enabled: boolean, patientId: string) {
  const [state, setState] = useState<{ patientId: string; appointments: MessageAppointmentOption[]; error?: string }>({ patientId: "", appointments: [] });
  useEffect(() => {
    if (!enabled || !patientId) return;
    let current = true;
    getMessageAppointmentsAction(patientId).then((result) => {
      if (!current) return;
      setState({ patientId, appointments: result.appointments, error: result.ok ? undefined : result.message });
    }).catch(() => {
      if (current) setState({ patientId, appointments: [], error: "Não foi possível carregar as consultas. Preencha as variáveis manualmente." });
    });
    return () => { current = false; };
  }, [enabled, patientId]);
  if (!enabled || state.patientId !== patientId) return { appointments: [], error: undefined };
  return state;
}
