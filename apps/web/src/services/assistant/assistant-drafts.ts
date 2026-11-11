import { financeEntryCreateSchema } from "@/utils/validators/finance-entry";
import { patientSchema } from "@/utils/validators/patient";
import { ASSISTANT_FIELD_LABELS } from "@/constants/whatsapp-assistant";
import type { AssistantFields, AssistantOperation } from "@/types/whatsapp-assistant";

export function parseAssistantDraft(operation: AssistantOperation, fields: AssistantFields) {
  if (operation === "paciente") return patientSchema.safeParse({
    name: fields.name ?? "", phone: fields.phone ?? "", email: fields.email, cpf: fields.cpf,
    birthDate: fields.birthDate, whatsappConsent: false, emailConsent: false,
  });
  return financeEntryCreateSchema.safeParse({
    type: operation, description: fields.description ?? "", valueCents: fields.value ?? "", date: fields.date ?? "",
    dueDate: fields.dueDate || fields.date || "", category: fields.category || "Outros",
    status: fields.status || "previsto", recurrenceCount: 1,
  });
}

export function summarizeAssistantDraft(operation: AssistantOperation, fields: AssistantFields) {
  if (operation === "paciente") {
    const displayed = ["name", "phone", "email", "cpf", "birthDate"] as const;
    return [`Novo paciente`, ...displayed.filter((key) => fields[key]).map((key) => {
      if (key === "birthDate" && fields.birthDate) return `Nascimento: ${fields.birthDate.split("-").reverse().join("/")}`;
      return `${ASSISTANT_FIELD_LABELS[key]}: ${fields[key]}`;
    }), "Consentimentos WhatsApp/e-mail: não concedidos. Colete separadamente."].join("\n");
  }
  return [`Nova ${operation}`, `Descrição: ${fields.description}`, `Valor: R$ ${fields.value}`, `Data: ${fields.date}`,
    `Vencimento: ${fields.dueDate || fields.date}`, `Categoria: ${fields.category || "Outros"}`,
    `Situação: ${fields.status || "previsto"}`, "Sem vínculo com paciente. Sem recorrência."].join("\n");
}

export function normalizeAssistantCommand(value: string) {
  return value.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
}
