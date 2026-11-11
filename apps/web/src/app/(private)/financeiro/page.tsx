import { FinanceDashboard } from "@/components/finance/finance-dashboard";
import { requireUser } from "@/lib/auth/require-user";
import { getFinanceOverview } from "@/services/finance/finance-overview";
import { listIssuedReceipts } from "@/services/documents/document-receipts";

export default async function FinanceiroPage() {
  const user = await requireUser();
  const [overview, receipts] = await Promise.all([getFinanceOverview(user.id), listIssuedReceipts(user.id)]);
  return <FinanceDashboard {...overview} receipts={receipts} />;
}
