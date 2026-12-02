"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { Eye, EyeOff } from "lucide-react";
import { loginAndSetSession } from "@/actions/login";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { publicRoutes } from "@/lib/seo/public-routes";
import { loginResolver, type LoginInput } from "@/utils/validators/login";
import { safePostLoginPath } from "@/utils/normalizers/login-redirect";

function getLoginNotice(searchParams: URLSearchParams) {
  if (searchParams.get("verified") === "1") {
    return { title: "E-mail confirmado", message: "Sua conta está pronta. Entre normalmente." };
  }
  if (searchParams.get("reset") === "1") {
    return { title: "Senha alterada", message: "Entre usando sua nova senha." };
  }
  if (searchParams.get("verify") === "1") {
    return { title: "Confirme seu e-mail", message: "Enviamos um link de confirmação antes do primeiro acesso." };
  }
  if (searchParams.has("google")) {
    return { title: "Não foi possível entrar com Google", message: "Confira a configuração OAuth ou tente novamente." };
  }
  return null;
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [formError, setFormError] = React.useState<string | null>(null);
  const [passwordVisible, setPasswordVisible] = React.useState(false);
  const notice = getLoginNotice(new URLSearchParams(searchParams.toString()));
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginInput>({ resolver: loginResolver, defaultValues: { email: "", password: "", rememberMe: true } });

  async function onSubmit(values: LoginInput) {
    setFormError(null);
    const result = await loginAndSetSession(values);
    if (result.error) { setFormError(result.errorUserMessage); return; }
    router.push(safePostLoginPath(searchParams.get("next")));
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="space-y-2"><Label htmlFor="email">E-mail</Label><Input id="email" type="email" autoComplete="email" placeholder="seu@email.com" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined} {...register("email")} />{errors.email ? <p id="email-error" className="text-sm text-destructive">{errors.email.message}</p> : null}</div>
      <div className="space-y-2"><div className="flex items-center justify-between"><Label htmlFor="password">Senha</Label><Link className="text-xs font-medium text-primary hover:underline" href={publicRoutes.recoverPassword}>Esqueci a senha</Link></div><div className="relative"><Input id="password" type={passwordVisible ? "text" : "password"} autoComplete="current-password" placeholder="••••••••" className="pr-12" aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? "password-error" : undefined} {...register("password")} /><button type="button" className="absolute right-0 top-0 grid size-11 place-items-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" aria-label={passwordVisible ? "Ocultar senha" : "Mostrar senha"} onClick={() => setPasswordVisible((value) => !value)}>{passwordVisible ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}</button></div>{errors.password ? <p id="password-error" className="text-sm text-destructive">{errors.password.message}</p> : null}</div>
      <label className="flex items-center gap-2 text-sm text-muted-foreground"><Checkbox aria-label="Lembrar de mim neste dispositivo" {...register("rememberMe")} />Lembrar de mim neste dispositivo</label>
      <Button type="submit" className="w-full" disabled={isSubmitting}>Entrar</Button>
      {notice ? <Alert><AlertTitle>{notice.title}</AlertTitle><AlertDescription>{notice.message}</AlertDescription></Alert> : null}
      {formError && <Alert variant="destructive"><AlertTitle>Não foi possível entrar</AlertTitle><AlertDescription>{formError} Se você costuma entrar com Google, continue pelo botão abaixo ou use “Esqueci a senha” para definir uma senha do aplicativo.</AlertDescription></Alert>}
      <p className="text-sm text-muted-foreground">Entrou com Google e quer usar e-mail e senha? <Link href={publicRoutes.recoverPassword} className="font-medium text-primary hover:underline">Definir senha do aplicativo</Link>. Use o mesmo e-mail da sua conta.</p>
      <Button asChild variant="outline" className="w-full"><a href={searchParams.get("next") === "/admin" ? "/api/auth/google/start?next=/admin" : "/api/auth/google/start"}><svg aria-hidden="true" className="size-4" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>Continuar com Google</a></Button>
    </form>
  );
}
