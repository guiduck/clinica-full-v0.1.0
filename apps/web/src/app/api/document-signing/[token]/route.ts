import { cookies } from "next/headers";
import { getSigningRequest, requireVerifiedSigning, signingCookieName } from "@/services/documents/document-signatures";
import { readPrivateObject } from "@/services/storage/r2-storage";
import { sha256 } from "@/services/documents/document-integrity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow", "X-Content-Type-Options": "nosniff" };
  try {
    const record = await getSigningRequest((await params).token);
    requireVerifiedSigning(record, (await cookies()).get(signingCookieName(record.id))?.value);
    const key = record.signedStorageKey ?? record.document.storageKey;
    const expected = record.signedSha256 ?? record.document.sha256;
    const bytes = await readPrivateObject(key, record.document.userId);
    if (!expected || sha256(bytes) !== expected) return new Response("Integridade inválida. Contate o profissional.", { status: 409, headers });
    const disposition = new URL(request.url).searchParams.get("inline") === "1" ? "inline" : "attachment";
    return new Response(Buffer.from(bytes), { headers: { ...headers, "Content-Type": "application/pdf", "Content-Disposition": `${disposition}; filename="documento${record.signedAt ? "-assinado" : ""}.pdf"` } });
  } catch { return new Response("Confirme sua identidade ou solicite um novo link.", { status: 403, headers }); }
}
