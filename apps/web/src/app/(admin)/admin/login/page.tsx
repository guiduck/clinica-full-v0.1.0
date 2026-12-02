import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { AdminLogin } from "@/components/adminLogin";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Acesso administrativo | Clínica Full", robots: { index: false, follow: false } };

export default async function AdminLoginPage() {
  const user = await getCurrentUser();
  if (user?.isAdmin) redirect("/admin");
  return <AdminLogin />;
}
