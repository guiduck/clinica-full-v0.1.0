export const CLINICAL_CONTENT_FIELDS = [
  { key: "free", label: "Registro livre" },
  { key: "subjective", label: "Subjetivo — relato do paciente" },
  { key: "objective", label: "Objetivo — observações do profissional" },
  { key: "assessment", label: "Avaliação do profissional" },
  { key: "plan", label: "Plano e combinados" },
] as const;

export const CLINICAL_MOOD_OPTIONS = Array.from({ length: 10 }, (_, index) => ({
  value: String(index + 1), label: `${index + 1}/10`,
}));
