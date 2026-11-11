import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { decryptSensitiveValue } from "@/lib/security/encryption";

export const dynamic = "force-dynamic";
export async function GET(_request: Request, { params }: { params: Promise<{ documentId: string }> }) {
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401, headers });
  const { documentId } = await params;
  const document = await prisma.patientDocument.findFirst({ where: { id: documentId, userId: user.id }, include: { signatureRequest: true } });
  if (!document?.signatureRequest?.encryptedEvidence) return new Response(null, { status: 404, headers });
  const evidence = decryptSensitiveValue(document.signatureRequest.encryptedEvidence);
  await prisma.documentEvent.create({ data: { documentId, actorId: user.id, kind: "evidence_download" } });
  return Response.json(evidence, { headers: { ...headers, "Content-Disposition": 'attachment; filename="evidencias-assinatura.json"' } });
}
