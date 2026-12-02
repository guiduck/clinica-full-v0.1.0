import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/require-admin";
import { AdminDashboard } from "@/components/adminDashboard";
import { getAdminHealthView } from "@/services/admin/service-health";
import { getAdminAiUsage, usageDays } from "@/services/admin/ai-usage-report";
import { getAdminNotices } from "@/services/admin/admin-notices";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Administração | Clínica Full", robots: { index: false, follow: false } };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ days?: string; cursor?: string }> }) {
  await requireAdmin();
  const query = await searchParams;
  const [health, ai] = await Promise.all([getAdminHealthView(), getAdminAiUsage(usageDays(query.days), query.cursor)]);
  return <AdminDashboard view={{ health, ai, notices: getAdminNotices() }} />;
}
