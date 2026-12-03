import { CLINICAL_CONTENT_FIELDS } from "@/constants/clinical-records";
import type { ClinicalContent } from "@/types/clinical-records";

export function ClinicalEvolutionDetails({ content }: { content: Partial<ClinicalContent> }) {
  return <dl className="space-y-3">{CLINICAL_CONTENT_FIELDS.map(({ key, label }) => {
    const text = content[key]?.trim();
    if (!text) return null;
    return <div key={key}><dt className="text-xs font-medium text-muted-foreground">{label}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm">{text}</dd></div>;
  })}</dl>;
}
