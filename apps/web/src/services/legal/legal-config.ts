import { z } from "zod";
import { LEGAL_VERSION } from "@/constants/legal";
import { isValidCpf, isValidCnpj } from "@/utils/validators/brazilian-documents";

export function getLegalConfig() {
  const name = process.env.LEGAL_OPERATOR_NAME?.trim();
  const document = process.env.LEGAL_OPERATOR_DOCUMENT?.trim();
  const email = process.env.LEGAL_PRIVACY_EMAIL?.trim();
  const placeholders = ["nome completo ou razão social", "nome completo", "razão social", "seu nome", "seu nome ou razão social"];
  const validName = Boolean(name && !placeholders.includes(name.toLowerCase()));
  const validDocument = Boolean(document && (isValidCpf(document) || isValidCnpj(document)));
  const validEmail = Boolean(email && z.string().email().safeParse(email).success && !/@(example\.com|exemplo\.com|seudominio\.com)$|\.invalid$/i.test(email));
  return {
    version: LEGAL_VERSION,
    name: name || "Responsável pelo serviço: identificação pendente",
    document: document || "CPF/CNPJ pendente",
    email: validEmail ? email! : null,
    address: process.env.LEGAL_OPERATOR_ADDRESS?.trim() || null,
    complete: validName && validDocument && validEmail,
  };
}
