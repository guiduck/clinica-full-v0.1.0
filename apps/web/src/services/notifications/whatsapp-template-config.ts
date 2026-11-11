import {
  getWhatsAppTemplateDefinition,
  type WhatsAppTemplateKey,
} from "@/constants/whatsapp-message-templates";

export function getWhatsAppTemplateId(
  key: WhatsAppTemplateKey,
  env: NodeJS.ProcessEnv = process.env,
) {
  const definition = getWhatsAppTemplateDefinition(key);
  if (!definition) return null;
  return env[definition.environmentVariable]?.trim() || null;
}

export function hasRequiredAppointmentTemplates(env: NodeJS.ProcessEnv = process.env) {
  return Boolean(
    getWhatsAppTemplateId("appointment_confirmation", env) &&
      getWhatsAppTemplateId("appointment_reminder", env),
  );
}
