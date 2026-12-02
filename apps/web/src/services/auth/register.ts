import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth/password";
import { createAPIError } from "@/lib/errors/create-api-error";
import type { APIResponse, UserDTO } from "@/types/api";
import { isEmailVerificationRequired } from "@/services/email/email-config";
import { sendAccountVerification } from "@/services/auth/email-flows";
import { LEGAL_VERSION } from "@/constants/legal";
import { LOCAL_ADMIN_EMAIL } from "@/constants/admin-auth";

type RegisterUserInput = {
  name: string;
  email: string;
  cpf: string;
  password: string;
};

export async function registerUser(input: RegisterUserInput): Promise<APIResponse<UserDTO & { requiresEmailVerification: boolean }>> {
  const email = input.email.trim().toLowerCase();
  if (email === LOCAL_ADMIN_EMAIL) return createAPIError("Não foi possível cadastrar este e-mail.", 409);
  const existingUser = await prisma.user.findUnique({
    where: {
      email
    }
  });

  if (existingUser) {
    return createAPIError("Ja existe uma conta com este e-mail.", 409);
  }
  const cpf = input.cpf.replace(/\D/g, "");
  const existingCpf = await prisma.user.findUnique({ where: { cpf }, select: { id: true } });
  if (existingCpf) {
    return createAPIError("Já existe uma conta com este CPF.", 409);
  }

  const requiresEmailVerification = isEmailVerificationRequired();
  const user = await prisma.user.create({
    data: {
      name: input.name,
      email,
      cpf,
      passwordHash: hashPassword(input.password),
      emailVerifiedAt: requiresEmailVerification ? null : new Date(),
      legalAcceptances: { create: { version: LEGAL_VERSION } },
    }
  });

  if (requiresEmailVerification) {
    try {
      await sendAccountVerification(user);
    } catch {
      await prisma.user.delete({ where: { id: user.id } });
      return createAPIError("Não foi possível enviar a confirmação. Confira o provedor de e-mail e tente novamente.", 502);
    }
  }

  return {
    status: 201,
    error: false,
    errorUserMessage: "",
    headers: null,
    data: {
      id: user.id,
      name: user.name,
      email: user.email,
      requiresEmailVerification,
    }
  };
}
