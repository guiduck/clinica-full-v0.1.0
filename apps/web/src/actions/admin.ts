"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { setSessionCookie } from "@/lib/auth/session";
import { requireAdmin } from "@/lib/auth/require-admin";
import { authenticateAdmin } from "@/services/admin/admin-auth";
import { runServiceHealthChecks } from "@/services/admin/service-health";
import { safeAuditLog } from "@/services/audit/safe-audit-log";

const credentials = z.object({ username: z.string().trim().min(1).max(128), password: z.string().min(1).max(512) });

export async function adminLoginAction(input: { username: string; password: string }) {
  const parsed = credentials.safeParse(input);
  if (!parsed.success) return { ok: false as const, message: "Informe usuário e senha." };
  try {
    const session = await authenticateAdmin(parsed.data.username, parsed.data.password);
    if (!session) return { ok: false as const, message: "Não foi possível entrar. Confira as credenciais; após várias tentativas, aguarde 15 minutos." };
    await setSessionCookie(session.token, session.expiresAt);
    return { ok: true as const };
  } catch {
    console.error("[admin]", { operation: "login", code: "LOGIN_FAILED" });
    return { ok: false as const, message: "Não foi possível entrar agora. Confira a atualização do serviço e tente novamente." };
  }
}

export async function refreshAdminHealthAction() {
  const admin = await requireAdmin();
  try {
    await runServiceHealthChecks();
    safeAuditLog({ userId: admin.id, action: "SERVICE_HEALTH_CHECK", entity: "system" });
    revalidatePath("/admin");
    return { ok: true, message: "Verificações atualizadas. Consulte o tipo e o horário de cada resultado." };
  } catch {
    console.error("[admin]", { operation: "health", code: "HEALTH_CHECK_FAILED" });
    return { ok: false, message: "Não foi possível concluir todas as verificações. Tente novamente." };
  }
}
