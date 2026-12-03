import { z } from "zod";

export const patientGeneralNotesContentSchema = z.object({
  chiefComplaint: z.string().max(10_000, "A queixa principal deve ter no máximo 10.000 caracteres."),
  notes: z.string().max(10_000, "As notas internas devem ter no máximo 10.000 caracteres."),
}).strict();

export const patientGeneralNotesSchema = patientGeneralNotesContentSchema.extend({
  revision: z.string().datetime({ message: "Recarregue o paciente para obter a versão atual dos dados." }),
}).strict();

export const patientGeneralNotesPatientIdSchema = z.string().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/);
