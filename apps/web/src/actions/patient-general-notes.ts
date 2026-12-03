"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/require-user";
import { DomainError, getDomainErrorMessage } from "@/lib/errors/domain-errors";
import { savePatientGeneralNotes } from "@/services/clinical/patient-general-notes";
import { patientGeneralNotesPatientIdSchema, patientGeneralNotesSchema } from "@/utils/validators/patient-general-notes";

export async function savePatientGeneralNotesAction(patientId: string, input: unknown) {
  const user = await requireUser();
  if (!patientGeneralNotesPatientIdSchema.safeParse(patientId).success) return { ok: false as const, message: "Paciente não encontrado." };
  const parsed = patientGeneralNotesSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, message: parsed.error.issues[0]?.message ?? "Revise a queixa principal e as notas internas." };
  try {
    const data = await savePatientGeneralNotes(user.id, patientId, parsed.data);
    revalidatePath(`/pacientes/${patientId}`);
    return { ok: true as const, message: "Queixa principal e notas internas salvas.", data };
  } catch (error) {
    if (error instanceof DomainError && error.code === "CONFIGURATION") return { ok: false as const, message: "O salvamento está indisponível por uma configuração de segurança. Suas alterações continuam nesta tela. Avise o responsável técnico." };
    return { ok: false as const, message: getDomainErrorMessage(error, "Não foi possível salvar agora. Suas alterações continuam nesta tela.") };
  }
}
