import {
  normalizeWhatsAppTemplateVariable,
  type WhatsAppTemplateDefinition,
} from "@/constants/whatsapp-message-templates";
import type { MessageAppointmentOption } from "@/types/messages";

export function getWhatsAppTemplateDefaults(
  patientName: string,
  professionalName: string,
  appointment?: MessageAppointmentOption,
): Record<string, string> {
  return {
    patientName,
    professionalName,
    appointmentDate: appointment?.date ?? "",
    appointmentTime: appointment?.time ?? "",
    appointmentType: appointment?.type ?? "",
    // A data anterior não é inferida da nova consulta.
    previousDate: "",
    freeText: "",
  };
}

export function resolveWhatsAppTemplateValues(
  template: WhatsAppTemplateDefinition,
  defaults: Readonly<Record<string, string>>,
  overrides: Readonly<Record<string, string>>,
) {
  return Object.fromEntries(template.variableKeys.map((key) => {
    let value = overrides[key] ?? defaults[key] ?? "";
    const isName = key === "patientName" || key === "professionalName";
    if (isName && !value.trim()) value = defaults[key] ?? "";
    if ((key === "appointmentDate" || key === "previousDate") && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [year, month, day] = value.split("-");
      value = `${day}/${month}/${year}`;
    }
    return [key, normalizeWhatsAppTemplateVariable(value)];
  }));
}

export function toDateInputValue(value: string) {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(value)) return value;
  const [day, month, year] = value.split("/");
  return `${year}-${month}-${day}`;
}
