import Link from "next/link";
import { getLegalConfig } from "@/services/legal/legal-config";

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  const config = getLegalConfig();
  return <main className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
    <nav aria-label="Navegação jurídica" className="mb-8 flex flex-wrap gap-5 text-sm text-primary"><Link href="/">Início</Link><Link href="/termos">Termos de uso</Link><Link href="/privacidade">Privacidade</Link></nav>
    <h1 className="text-3xl font-bold tracking-tight">{title}</h1><p className="mt-3 text-sm text-muted-foreground">Versão de 11/11/2026</p>
    {!config.complete && <p role="status" className="mt-6 rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm">Identificação do responsável em configuração. Os dados de contato abaixo devem ser completados antes da operação pública do serviço.</p>}
    <article className="mt-8 space-y-8 text-sm leading-7 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_a]:text-primary [&_a]:underline">{children}
      <section><h2>Responsável e contato</h2><p>{config.name} · {config.document}</p>{config.address && <p>{config.address}</p>}{config.email && <p><a href={`mailto:${config.email}`}>{config.email}</a></p>}{!config.email && <p>Contato de privacidade: aguardando configuração pelo operador.</p>}</section>
    </article>
  </main>;
}
