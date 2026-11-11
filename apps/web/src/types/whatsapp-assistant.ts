export type AssistantOperation = "paciente" | "receita" | "despesa";
export type AssistantFields = Partial<Record<"name" | "phone" | "email" | "cpf" | "birthDate" | "description" | "value" | "date" | "dueDate" | "category" | "status", string>>;
export type AssistantState = { operation?: AssistantOperation; fields: AssistantFields; confirmationCode?: string; summary?: string };
export type AssistantInbound = { body: string; mediaUrl?: string; mediaType?: string; from: string; to: string; receivedAt: string; unsupportedMedia?: boolean };
export type AssistantOutbound = { body: string; to: string };
