export const CLINICAL_AI_CONSENT_VERSION = "2026-12-02";
export const CLINICAL_TRANSCRIPT_MAX = 200_000;
export const CLINICAL_INPUT_MAX = 240_000;
export const CLINICAL_SUMMARY_FIELDS = [
  { key: "overview", label: "Síntese do acompanhamento" },
  { key: "patientReports", label: "Relatos da pessoa" },
  { key: "professionalObservations", label: "Observações registradas pelo profissional" },
  { key: "recordedPractices", label: "Práticas e intervenções registradas" },
  { key: "agreedNextSteps", label: "Combinados registrados" },
  { key: "pointsToClarify", label: "Lacunas e pontos a conferir" },
] as const;
export const CLINICAL_SOURCE_OPTIONS = [
  { value: "manual", label: "Texto colado ou digitado" },
  { value: "google_meet_manual", label: "Texto exportado/copiado do Google Meet" },
  { value: "file", label: "Arquivo de transcrição" },
  { value: "audio", label: "Áudio transcrito e revisado" },
] as const;
