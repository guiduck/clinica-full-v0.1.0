import { z } from "zod";
import { LEGAL_VERSION } from "@/constants/legal";

export function getLegalConfig() {
  const name = process.env.LEGAL_OPERATOR_NAME?.trim();
  const document = process.env.LEGAL_OPERATOR_DOCUMENT?.trim();
  const email = process.env.LEGAL_PRIVACY_EMAIL?.trim();
  return {
    version: LEGAL_VERSION,
    name: name || "Responsável pelo serviço: identificação pendente",
    document: document || "CPF/CNPJ pendente",
    email: email && z.string().email().safeParse(email).success ? email : null,
    address: process.env.LEGAL_OPERATOR_ADDRESS?.trim() || null,
    complete: Boolean(name && document && email && z.string().email().safeParse(email).success),
  };
}
