import { z } from "zod";
import {
  getWhatsAppTemplateDefinition,
  getWhatsAppTemplateEditableFields,
  whatsappTemplateKeys,
} from "@/constants/whatsapp-message-templates";

export const scheduledMessageSchema = z
  .object({
    patientId: z.string().min(1, "Selecione o paciente."),
    channel: z.enum(["email", "whatsapp"]),
    subject: z.string().trim().max(160).optional(),
    body: z.string().trim().max(2000, "A mensagem deve ter até 2.000 caracteres.").optional(),
    templateKey: z.enum(whatsappTemplateKeys).optional(),
    templateValues: z.record(z.string(), z.string()).optional(),
    scheduledFor: z.string().datetime({ offset: true, message: "Informe uma data e hora válidas." }),
  })
  .superRefine((value, context) => {
    if (value.channel === "email") {
      if (!value.subject) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["subject"],
          message: "Informe o assunto do e-mail.",
        });
      }
      if (!value.body) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["body"],
          message: "Escreva a mensagem.",
        });
      }
      return;
    }

    if (!value.templateKey) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["templateKey"],
        message: "Escolha um modelo aprovado para o WhatsApp.",
      });
      return;
    }

    const template = getWhatsAppTemplateDefinition(value.templateKey);
    if (!template) return;
    if (value.body) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["body"], message: "WhatsApp programado aceita somente o modelo e suas variáveis." });
    }
    for (const key of Object.keys(value.templateValues ?? {})) {
      if (!template.variableKeys.includes(key)) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: ["templateValues", key], message: "Variável não permitida neste modelo." });
      }
    }
    for (const field of getWhatsAppTemplateEditableFields(template)) {
      const fieldValue = value.templateValues?.[field.key]?.trim() ?? "";
      if (field.required && !fieldValue) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["templateValues", field.key],
          message: `Preencha ${field.label.toLocaleLowerCase("pt-BR")}.`,
        });
      }
      if (fieldValue.length > field.maxLength) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["templateValues", field.key],
          message: `${field.label} deve ter até ${field.maxLength.toLocaleString("pt-BR")} caracteres.`,
        });
      }
    }
  });

export type ParsedScheduledMessageInput = z.infer<typeof scheduledMessageSchema>;
