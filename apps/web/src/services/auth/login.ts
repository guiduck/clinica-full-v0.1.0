import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { createAPIError } from "@/lib/errors/create-api-error";
import type { APIResponse, AuthResponse } from "@/types/api";
import { LOCAL_ADMIN_EMAIL } from "@/constants/admin-auth";

export async function loginUser(email: string, password: string): Promise<APIResponse<AuthResponse & { token: string; expiresAt: string }>> {
  if (email.trim().toLowerCase() === LOCAL_ADMIN_EMAIL) return createAPIError("E-mail ou senha inválidos.", 401);
  const user = await prisma.user.findUnique({
    where: {
      email: email.trim().toLowerCase()
    }
  });

  if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
    return createAPIError("E-mail ou senha inválidos.", 401);
  }

  if (process.env.EMAIL_REQUIRE_VERIFICATION === "true" && !user.emailVerifiedAt) {
    return createAPIError("Confirme seu e-mail antes de entrar.", 403);
  }

  const session = await createSession(user.id);

  return {
    status: 200,
    error: false,
    errorUserMessage: "",
    headers: null,
    data: {
      token: session.token,
      expiresAt: session.expiresAt.toISOString(),
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    }
  };
}
