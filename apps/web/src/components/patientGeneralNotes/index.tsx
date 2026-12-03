"use client";

import type { PatientGeneralNotesView } from "@/types/patient-general-notes";
import { GeneralNotesEditor } from "./general-notes-editor";

export type PatientGeneralNotesProps = { patientId: string; initialValue: PatientGeneralNotesView; onDirtyChange?: (dirty: boolean) => void };

export function PatientGeneralNotes(props: PatientGeneralNotesProps) {
  return <GeneralNotesEditor key={props.patientId} {...props} />;
}
