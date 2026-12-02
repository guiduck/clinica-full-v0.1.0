"use client";

import { useEffect, useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { maskBrazilianDate } from "@/utils/masks";
import { normalizeBrazilianDate } from "@/utils/normalizers";

export function FinanceDateFilter({ label, value, onValueChange }: {
  label: string;
  value: string;
  onValueChange: (isoDate: string | null) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState(value);
  const [blurred, setBlurred] = useState(false);
  // The URL is the committed filter. Partial typing is a local draft, while
  // navigation, clearing all filters and browser history replace that draft.
  useEffect(() => { setDraft(value); setBlurred(false); }, [value]);
  const invalid = Boolean(draft && !normalizeBrazilianDate(draft) && (blurred || draft.length === 10));

  return <div className="min-w-0">
    <Label htmlFor={id} className="text-xs">{label}</Label>
    <Input id={id} name={label === "De" ? "from" : "to"} className="mt-1"
      inputMode="numeric" autoComplete="off" placeholder="dd/mm/aaaa"
      value={draft} aria-invalid={invalid} aria-describedby={invalid ? `${id}-error` : undefined}
      onBlur={() => setBlurred(true)}
      onChange={(event) => {
        const next = maskBrazilianDate(event.target.value);
        setDraft(next); setBlurred(false);
        if (!next) { onValueChange(null); return; }
        const iso = normalizeBrazilianDate(next);
        if (iso) onValueChange(iso);
      }} />
    {invalid && <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-destructive">Informe uma data válida em dd/mm/aaaa.</p>}
  </div>;
}
