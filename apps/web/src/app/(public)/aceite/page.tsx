import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/require-user";
import { prisma } from "@/lib/prisma";
import { LEGAL_VERSION } from "@/constants/legal";
import { acceptLegalTermsAction } from "@/actions/legal";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Termos e privacidade", robots: { index: false, follow: false } };
export default async function LegalAcceptancePage() {
  const user = await requireUser();
  const accepted = await prisma.legalAcceptance.findUnique({ where: { userId_version: { userId: user.id, version: LEGAL_VERSION } } });
  if (accepted) redirect("/dashboard");
  return <main className="mx-auto max-w-xl px-5 py-16"><h1 className="text-2xl font-bold">Termos e privacidade</h1><p className="mt-4 text-sm leading-7">Antes de continuar, leia os termos atualizados de 11/11/2026. Eles descrevem a gestão de documentos, assinatura eletrônica simples e o assistente opcional de WhatsApp com IA.</p><p className="my-5 flex gap-5 text-primary underline"><Link href="/termos" target="_blank">Ler termos de uso</Link><Link href="/privacidade" target="_blank">Ler política de privacidade</Link></p><form action={acceptLegalTermsAction} className="space-y-6"><label className="flex items-start gap-3 text-sm"><input type="checkbox" name="accepted" value="yes" required className="mt-1 size-5 accent-primary" /><span>Li e aceito os termos de uso e estou ciente da política de privacidade. O uso do assistente com IA é opcional e tem ativação separada.</span></label><Button type="submit">Aceitar e continuar</Button></form></main>;
}
