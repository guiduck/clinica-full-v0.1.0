"use client";

import { CLINICAL_MOOD_OPTIONS } from "@/constants/clinical-records";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function ClinicalMoodInput({ id, value, onChange, disabled }: { id: string; value: number | null; onChange: (value: number | null) => void; disabled?: boolean }) {
  return <div><Label htmlFor={id}>Humor relatado</Label><Select value={value === null ? "unreported" : String(value)} onValueChange={(next) => onChange(next === "unreported" ? null : Number(next))} disabled={disabled}>
    <SelectTrigger id={id} className="mt-1.5" aria-describedby={`${id}-help`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="unreported">Não informado</SelectItem>{CLINICAL_MOOD_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
  </Select><p id={`${id}-help`} className="mt-1.5 text-xs text-muted-foreground">Preencha apenas se o paciente informou uma pontuação.</p></div>;
}
