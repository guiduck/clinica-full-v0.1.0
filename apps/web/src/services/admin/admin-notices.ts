import { getLegalConfig } from "@/services/legal/legal-config";
import type { AdminDashboardView } from "@/types/admin";

export function getAdminNotices(): AdminDashboardView["notices"] {
  const notices: AdminDashboardView["notices"] = [];
  if (!getLegalConfig().complete) notices.push({ key: "legal", title: "Identificação do responsável pendente", message: "Os dados jurídicos estão incompletos. Isso não bloqueia os testes nem a atualização. Preencha nome, CPF/CNPJ e contato de privacidade quando forem definidos; as páginas públicas indicam a pendência." });
  if (!process.env.ADMIN_EMAILS?.trim()) notices.push({ key: "admin_emails", title: "E-mails administrativos não configurados", message: "A lista ADMIN_EMAILS ainda não foi preenchida. O acesso por e-mail só é liberado para contas verificadas dessa lista." });
  if (process.env.ADMIN_PASSWORD === "admin123") notices.push({ key: "demo_password", title: "Senha administrativa de demonstração", message: "A credencial de teste solicitada está ativa. Troque ADMIN_PASSWORD por uma senha exclusiva antes de ampliar o acesso ao aplicativo." });
  return notices;
}
