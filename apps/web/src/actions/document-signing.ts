"use server";

import { cookies, headers } from "next/headers";
import { isIP } from "node:net";
import { getDomainErrorMessage } from "@/lib/errors/domain-errors";
import { getSigningRequest, sendSigningCode, signDocument, signingCookieName, verifySigningCode } from "@/services/documents/document-signatures";

export async function sendDocumentCodeAction(token: string) {
  try { await sendSigningCode(token); return { ok: true, message: "Código enviado ao e-mail cadastrado. Ele expira em 10 minutos." }; }
  catch (error) { return { ok: false, message: getDomainErrorMessage(error, "Não foi possível enviar o código. Tente novamente.") }; }
}

export async function verifyDocumentCodeAction(token: string, code: string) {
  try {
    const verified = await verifySigningCode(token, code);
    (await cookies()).set(signingCookieName(verified.id), verified.secret, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict",
      maxAge: 600, path: "/",
    });
    return { ok: true, message: "Identidade confirmada. Leia o documento antes de assinar." };
  } catch (error) { return { ok: false, message: getDomainErrorMessage(error) }; }
}

export async function signPatientDocumentAction(token: string, input: unknown) {
  try {
    const request = await getSigningRequest(token);
    const secret = (await cookies()).get(signingCookieName(request.id))?.value;
    const requestHeaders = await headers();
    // Only trust IP headers when the deployed reverse proxy strips/replaces client input.
    const ipHeader = process.env.TRUST_PROXY_IP_HEADER?.trim().toLowerCase();
    const candidate = ipHeader ? requestHeaders.get(ipHeader)?.split(",")[0]?.trim() : undefined;
    const ip = candidate && isIP(candidate) ? candidate : null;
    await signDocument(token, secret, input, { ip, userAgent: requestHeaders.get("user-agent") ?? "não disponível" });
    return { ok: true, message: "Documento assinado. Baixe e guarde sua cópia." };
  } catch (error) { return { ok: false, message: getDomainErrorMessage(error, "Não foi possível assinar. Revise os dados e tente novamente.") }; }
}
