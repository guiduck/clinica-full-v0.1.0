import { normalizeWhatsAppPhone } from "@/utils/whatsapp/addresses";

export const WHATSAPP_FREE_TEXT_MAX_LENGTH = 1_600;
export const WHATSAPP_RENDERED_BODY_MAX_LENGTH = 1_600;

export const whatsappTemplateKeys = [
  "patient_welcome",
  "appointment_confirmation",
  "appointment_reminder",
  "appointment_rescheduled",
  "appointment_canceled",
  "birthday_greeting",
  "personal_message",
] as const;

export type WhatsAppTemplateKey = (typeof whatsappTemplateKeys)[number];

export type WhatsAppTemplateEditableField = Readonly<{
  key: string;
  label: string;
  placeholder: string;
  maxLength: number;
  inputMode?: "text" | "date" | "time";
  multiline?: boolean;
  required?: boolean;
}>;

export type WhatsAppTemplateDefinition = Readonly<{
  key: WhatsAppTemplateKey;
  name: string;
  label: string;
  description: string;
  category: "UTILITY" | "MARKETING";
  environmentVariable: string;
  editableFields: readonly WhatsAppTemplateEditableField[];
  variableKeys: readonly string[];
  render: (variables: Readonly<Record<string, string>>) => string;
}>;

const freeTextField: WhatsAppTemplateEditableField = {
  key: "freeText",
  label: "Mensagem livre",
  placeholder: "Escreva uma observação complementar, sem informações clínicas sensíveis.",
  maxLength: WHATSAPP_FREE_TEXT_MAX_LENGTH,
  multiline: true,
  required: true,
};

const shortField = (
  key: string,
  label: string,
  placeholder: string,
  inputMode?: "date" | "time",
): WhatsAppTemplateEditableField => ({
  key,
  label,
  placeholder,
  maxLength: 80,
  inputMode,
  required: true,
});

export const whatsappMessageTemplates: readonly WhatsAppTemplateDefinition[] = [
  {
    key: "patient_welcome",
    name: "clinica_full_boas_vindas_v1",
    label: "Boas-vindas",
    description: "Confirma o cadastro do paciente e abre o canal de atendimento.",
    category: "UTILITY",
    environmentVariable: "TWILIO_TEMPLATE_PATIENT_WELCOME",
    editableFields: [freeTextField],
    variableKeys: ["patientName", "professionalName", "freeText"],
    render: ({ patientName, professionalName, freeText }) =>
      `Olá, ${patientName}. Seu cadastro no consultório de ${professionalName} foi concluído. ${freeText}. Para continuar o atendimento, responda a esta mensagem.`,
  },
  {
    key: "appointment_confirmation",
    name: "clinica_full_consulta_agendada_v1",
    label: "Consulta agendada",
    description: "Informa data, horário e tipo da nova consulta.",
    category: "UTILITY",
    environmentVariable: "TWILIO_TEMPLATE_APPOINTMENT_CONFIRMATION",
    editableFields: [
      shortField("appointmentDate", "Data da consulta", "dd/mm/aaaa", "date"),
      shortField("appointmentTime", "Horário", "hh:mm", "time"),
      shortField("appointmentType", "Tipo de atendimento", "Sessão individual"),
      freeTextField,
    ],
    variableKeys: [
      "patientName",
      "professionalName",
      "appointmentDate",
      "appointmentTime",
      "appointmentType",
      "freeText",
    ],
    render: ({ patientName, professionalName, appointmentDate, appointmentTime, appointmentType, freeText }) =>
      `Olá, ${patientName}. Sua consulta com ${professionalName} foi agendada para ${appointmentDate}, às ${appointmentTime}. Tipo de atendimento: ${appointmentType}. ${freeText}. Responda SIM para confirmar ou NÃO para informar que não poderá comparecer.`,
  },
  {
    key: "appointment_reminder",
    name: "clinica_full_lembrete_consulta_v1",
    label: "Lembrete de consulta",
    description: "Lembra o paciente de uma consulta já marcada.",
    category: "UTILITY",
    environmentVariable: "TWILIO_TEMPLATE_APPOINTMENT_REMINDER",
    editableFields: [
      shortField("appointmentDate", "Data da consulta", "dd/mm/aaaa", "date"),
      shortField("appointmentTime", "Horário", "hh:mm", "time"),
      freeTextField,
    ],
    variableKeys: ["patientName", "professionalName", "appointmentDate", "appointmentTime", "freeText"],
    render: ({ patientName, professionalName, appointmentDate, appointmentTime, freeText }) =>
      `Olá, ${patientName}. Este é um lembrete da sua consulta com ${professionalName} em ${appointmentDate}, às ${appointmentTime}. ${freeText}. Para confirmar ou pedir uma alteração, responda a esta mensagem.`,
  },
  {
    key: "appointment_rescheduled",
    name: "clinica_full_consulta_remarcada_v1",
    label: "Consulta remarcada",
    description: "Comunica a nova data e o novo horário da consulta.",
    category: "UTILITY",
    environmentVariable: "TWILIO_TEMPLATE_APPOINTMENT_RESCHEDULED",
    editableFields: [
      shortField("previousDate", "Data anterior", "dd/mm/aaaa", "date"),
      shortField("appointmentDate", "Nova data", "dd/mm/aaaa", "date"),
      shortField("appointmentTime", "Novo horário", "hh:mm", "time"),
      freeTextField,
    ],
    variableKeys: ["patientName", "professionalName", "previousDate", "appointmentDate", "appointmentTime", "freeText"],
    render: ({ patientName, professionalName, previousDate, appointmentDate, appointmentTime, freeText }) =>
      `Olá, ${patientName}. Sua consulta com ${professionalName}, antes prevista para ${previousDate}, foi remarcada para ${appointmentDate}, às ${appointmentTime}. ${freeText}. Se precisar de ajuda, responda a esta mensagem.`,
  },
  {
    key: "appointment_canceled",
    name: "clinica_full_consulta_cancelada_v1",
    label: "Consulta cancelada",
    description: "Informa o cancelamento de uma consulta.",
    category: "UTILITY",
    environmentVariable: "TWILIO_TEMPLATE_APPOINTMENT_CANCELED",
    editableFields: [
      shortField("appointmentDate", "Data da consulta", "dd/mm/aaaa", "date"),
      shortField("appointmentTime", "Horário", "hh:mm", "time"),
      freeTextField,
    ],
    variableKeys: ["patientName", "professionalName", "appointmentDate", "appointmentTime", "freeText"],
    render: ({ patientName, professionalName, appointmentDate, appointmentTime, freeText }) =>
      `Olá, ${patientName}. A consulta com ${professionalName} prevista para ${appointmentDate}, às ${appointmentTime}, foi cancelada. ${freeText}. Para combinar um novo horário, responda a esta mensagem.`,
  },
  {
    key: "birthday_greeting",
    name: "clinica_full_aniversario_v1",
    label: "Aniversário",
    description: "Envia uma felicitação pessoal escrita pelo profissional.",
    category: "MARKETING",
    environmentVariable: "TWILIO_TEMPLATE_BIRTHDAY_GREETING",
    editableFields: [freeTextField],
    variableKeys: ["patientName", "professionalName", "freeText"],
    render: ({ patientName, professionalName, freeText }) =>
      `Olá, ${patientName}. O consultório de ${professionalName} preparou uma mensagem especial para você: ${freeText}. Se desejar, responda por aqui.`,
  },
  {
    key: "personal_message",
    name: "clinica_full_mensagem_pessoal_v1",
    label: "Mensagem pessoal",
    description: "Usa um envelope aprovado com um texto livre do profissional.",
    category: "MARKETING",
    environmentVariable: "TWILIO_TEMPLATE_PERSONAL_MESSAGE",
    editableFields: [freeTextField],
    variableKeys: ["patientName", "professionalName", "freeText"],
    render: ({ patientName, professionalName, freeText }) =>
      `Olá, ${patientName}. O consultório de ${professionalName} enviou esta mensagem para você: ${freeText}. Para continuar a conversa, responda por aqui.`,
  },
];

export function getWhatsAppTemplateEditableFields(template: WhatsAppTemplateDefinition) {
  return [
    { ...shortField("patientName", "Nome do paciente", "Nome cadastrado"), required: false },
    { ...shortField("professionalName", "Nome do profissional", "Nome cadastrado"), required: false },
    ...template.editableFields,
  ];
}

export function getWhatsAppTemplateDefinition(key: string) {
  return whatsappMessageTemplates.find((template) => template.key === key);
}

export function normalizeWhatsAppTemplateVariable(value: string) {
  return value.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

export function buildWhatsAppTemplateVariables(
  template: WhatsAppTemplateDefinition,
  values: Readonly<Record<string, string>>,
) {
  return Object.fromEntries(
    template.variableKeys.map((key, index) => [
      String(index + 1),
      normalizeWhatsAppTemplateVariable(values[key] ?? ""),
    ]),
  );
}

export function buildWhatsAppWebUrl(phone: string, message: string) {
  const digits = normalizeWhatsAppPhone(phone);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message.trim())}`;
}
