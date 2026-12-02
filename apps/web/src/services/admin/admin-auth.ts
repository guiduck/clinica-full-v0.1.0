import { createHash, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth/session";
import { safeAuditLog } from "@/services/audit/safe-audit-log";
import { LOCAL_ADMIN_EMAIL } from "@/constants/admin-auth";

function matches(a: string, b: string) {
  return timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
}

export async function authenticateAdmin(username: string, password: string) {
  const configuredPassword = process.env.ADMIN_PASSWORD;
  const configuredUsername = process.env.ADMIN_USERNAME?.trim() || "admin";
  if (!configuredPassword) return null;
  const user = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('admin-local-login'))::text`;
    const now = new Date();
    const throttle = await tx.adminLoginThrottle.findUnique({ where: { key: "local-admin" } });
    if (throttle?.blockedUntil && throttle.blockedUntil > now) return null;
    const oldWindow = !throttle || now.getTime() - throttle.windowStart.getTime() > 15 * 60_000;
    if (!matches(username.trim(), configuredUsername) || !matches(password, configuredPassword)) {
      const failures = oldWindow ? 1 : throttle.failures + 1;
      const data = { failures, windowStart: oldWindow ? now : throttle.windowStart, blockedUntil: failures >= 5 ? new Date(now.getTime() + 15 * 60_000) : null };
      await tx.adminLoginThrottle.upsert({ where: { key: "local-admin" }, create: { key: "local-admin", ...data }, update: data });
      return null;
    }
    await tx.adminLoginThrottle.deleteMany({ where: { key: "local-admin" } });
    const administrator = await tx.user.upsert({ where: { email: LOCAL_ADMIN_EMAIL },
      create: { name: "Administrador", email: "admin@ia-prova.local", role: "admin", emailVerifiedAt: now },
      update: { role: "admin", emailVerifiedAt: now, passwordHash: null }, select: { id: true } });
    // Do not promote a pre-existing public account together with its old sessions.
    await tx.session.deleteMany({ where: { userId: administrator.id } });
    return administrator;
  });
  if (!user) return null;
  const session = await createSession(user.id);
  safeAuditLog({ userId: user.id, action: "ADMIN_LOGIN", entity: "session" });
  return session;
}
