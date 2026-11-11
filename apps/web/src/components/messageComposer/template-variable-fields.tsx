"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { WhatsAppTemplateEditableField } from "@/constants/whatsapp-message-templates";
import { toDateInputValue } from "@/utils/whatsapp/template-values";

export function TemplateVariableFields({ fields, values, onChange, freeTextMaxLength }: {
  fields: readonly WhatsAppTemplateEditableField[];
  values: Readonly<Record<string, string>>;
  onChange: (key: string, value: string) => void;
  freeTextMaxLength: number;
}) {
  return fields.map((field) => {
    const id = `template-${field.key}`;
    let value = values[field.key] ?? "";
    if (field.inputMode === "date") value = toDateInputValue(value);
    const maxLength = field.key === "freeText" ? freeTextMaxLength : field.maxLength;
    return (
      <div key={field.key} className="space-y-1.5">
        <Label htmlFor={id}>{field.label}</Label>
        {field.multiline && <Textarea id={id} value={value} onChange={(event) => onChange(field.key, event.target.value)} rows={5} maxLength={maxLength} placeholder={field.placeholder} />}
        {!field.multiline && <Input id={id} type={field.inputMode ?? "text"} value={value} onChange={(event) => onChange(field.key, event.target.value)} maxLength={maxLength} placeholder={field.placeholder} />}
        <p className="text-right text-xs text-muted-foreground">{value.length}/{maxLength.toLocaleString("pt-BR")}</p>
      </div>
    );
  });
}
