import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { isAdminIdentity } from "./admin-policy";

export async function requireAdmin() {
  const session = await getCurrentUser();
  if (!session) redirect("/admin/login");
  const user = await prisma.user.findUnique({ where: { id: session.id }, select: { id: true, email: true, role: true, emailOwnershipVerifiedAt: true } });
  if (!user || !isAdminIdentity(user)) notFound();
  return user;
}
