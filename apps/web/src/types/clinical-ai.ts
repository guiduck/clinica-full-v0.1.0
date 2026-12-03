import type { ClinicalSummaryContent } from "@/utils/validators/clinical-ai";
export type ClinicalSourceRef = { key: string; type: "transcript" | "evolution" | "reviewed_summary"; id: string; appointmentId: string; date: string; version: number | null; hash: string };
export type ClinicalSummaryView = { id: string; kind: "session" | "longitudinal"; appointmentId: string | null; status: string; stale: boolean; createdAt: string; reviewedAt: string | null; periodDays: number | null; sources: ClinicalSourceRef[]; content: ClinicalSummaryContent | null; errorCode: string | null };
export type ClinicalWorkspaceView = {
  consent: { transcriptAllowed: boolean; aiAllowed: boolean; updatedAt: string | null };
  appointments: { id: string; startsAt: string; type: string; status: string; videoUrl: string | null }[];
  transcripts: { id: string; appointmentId: string; version: number; source: string; createdAt: string; deleted: boolean }[];
  summaries: ClinicalSummaryView[];
  audioJobs: { id: string; appointmentId: string; status: string; createdAt: string; audioSeconds: number | null; errorCode: string | null }[];
  aiReady: boolean;
  evolutionAppointmentIds: string[];
  hasOlderAppointments: boolean;
  canGenerateLongitudinal: boolean;
  hasOlderSummaries: boolean;
};
