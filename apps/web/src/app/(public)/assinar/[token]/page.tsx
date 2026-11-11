import type { Metadata } from "next";
import { cookies } from "next/headers";
import { DocumentSigning } from "@/components/documentSigning";
import { getSigningRequest, requireVerifiedSigning, signingCookieName } from "@/services/documents/document-signatures";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Assinatura de documento", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function SignDocumentPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  try {
    const request = await getSigningRequest(token);
    let verified = false;
    try { requireVerifiedSigning(request, (await cookies()).get(signingCookieName(request.id))?.value); verified = true; } catch { /* Show identity verification only. */ }
    const [local, domain] = request.signerEmail.split("@");
    return <main className="mx-auto max-w-4xl px-4 py-10"><DocumentSigning token={token} verified={verified} signed={Boolean(request.signedAt)}
      maskedEmail={`${local[0]}***@${domain}`} signerName={verified ? request.signerName : undefined}
      title={verified ? request.document.title : "Documento privado"} version={request.document.version}
      originalHash={verified ? request.document.sha256 : null} /></main>;
  } catch {
    return <main className="mx-auto max-w-xl px-4 py-16"><h1 className="text-2xl font-bold">Link indisponível</h1><p className="mt-3">Este link expirou ou foi revogado. Peça um novo link ao profissional responsável.</p></main>;
  }
}
