import type { z } from "zod";
import type { patientGeneralNotesSchema } from "@/utils/validators/patient-general-notes";

export type PatientGeneralNotesView = z.infer<typeof patientGeneralNotesSchema>;
