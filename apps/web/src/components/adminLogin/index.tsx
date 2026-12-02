"use client";

import Link from "next/link";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { adminLoginAction } from "@/actions/admin";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AdminLogin() {
  const router = useRouter();
  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState<"username" | "password" | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const username = String(data.get("username") || "").trim();
    const password = String(data.get("password") || "");
    setError(""); setFieldError(null);
    if (!username) { setFieldError("username"); usernameRef.current?.focus(); return; }
    if (!password) { setFieldError("password"); passwordRef.current?.focus(); return; }
    start(async () => {
      try {
        const result = await adminLoginAction({ username, password });
        if (!result.ok) { setError(result.message); return; }
        router.replace("/admin"); router.refresh();
      } catch { setError("Não foi possível entrar agora. Tente novamente."); }
    });
  }

  return <main className="grid min-h-[100dvh] place-items-center bg-background px-4 py-8">
    <Card className="w-full max-w-md space-y-6 p-6 sm:p-8">
      <div><span className="mb-4 inline-flex size-11 items-center justify-center rounded-xl bg-brand-soft text-primary"><ShieldCheck aria-hidden="true" className="size-6" /></span><h1 className="text-2xl font-semibold">Acesso administrativo</h1><p className="mt-2 text-sm text-muted-foreground">Painel de operação da Clínica Full. Entre com as credenciais administrativas configuradas pelo responsável pelo serviço.</p></div>
      <form noValidate onSubmit={submit} aria-busy={pending} className="space-y-5">
        <div className="space-y-2"><Label htmlFor="admin-username">Usuário administrativo</Label><Input ref={usernameRef} id="admin-username" name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required disabled={pending} aria-invalid={fieldError === "username"} aria-describedby={fieldError === "username" ? "admin-username-error" : undefined} />{fieldError === "username" && <p role="alert" id="admin-username-error" className="text-sm text-destructive">Informe o usuário administrativo.</p>}</div>
        <div className="space-y-2"><Label htmlFor="admin-password">Senha administrativa</Label><div className="relative"><Input ref={passwordRef} id="admin-password" name="password" type={visible ? "text" : "password"} autoComplete="current-password" required disabled={pending} className="pr-12" aria-invalid={fieldError === "password"} aria-describedby={fieldError === "password" ? "admin-password-error" : undefined} /><button type="button" disabled={pending} onClick={() => setVisible((current) => !current)} className="absolute right-0 top-0 grid size-11 place-items-center rounded-md text-muted-foreground hover:bg-interaction-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" aria-label={visible ? "Ocultar senha" : "Mostrar senha"}>{visible ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}</button></div>{fieldError === "password" && <p role="alert" id="admin-password-error" className="text-sm text-destructive">Informe a senha administrativa.</p>}</div>
        {error && <Alert variant="destructive"><AlertTitle>Não foi possível entrar</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}
        <Button type="submit" disabled={pending} className="w-full">{pending ? "Entrando…" : "Entrar na administração"}</Button>
      </form>
      <div className="space-y-3 border-t pt-5"><p className="text-sm text-muted-foreground">Também é possível usar uma conta autorizada pelo responsável.</p><Button asChild variant="outline" className="w-full"><Link href="/login?next=/admin">Entrar com conta do aplicativo</Link></Button><Button asChild variant="outline" className="w-full"><a href="/api/auth/google/start?next=/admin">Continuar com Google</a></Button></div>
      <Link href="/" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">Voltar ao início</Link>
    </Card>
  </main>;
}
