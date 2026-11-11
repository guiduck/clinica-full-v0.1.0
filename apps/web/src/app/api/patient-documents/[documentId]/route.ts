import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { readPrivateObject, signPrivateDownload } from "@/services/storage/r2-storage";
import { isLocalDocumentStorage } from "@/services/storage/local-private-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ documentId: string }> }) {
  const user = await getCurrentUser();
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
  if (!user) return NextResponse.json({ message: "Entre na sua conta." }, { status: 401, headers });
  const { documentId } = await context.params;
  const document = await prisma.patientDocument.findFirst({ where: { id: documentId, userId: user.id } });
  if (!document) return NextResponse.json({ message: "Arquivo não encontrado." }, { status: 404, headers });
  const extension = document.contentType === "application/pdf" ? "pdf" : "png";
  const filename = document.title.toLowerCase().endsWith(`.${extension}`) ? document.title : `${document.title}.${extension}`;
  try {
    const signature = await prisma.documentSignatureRequest.findUnique({ where: { documentId } });
    const useOriginal = new URL(request.url).searchParams.get("original") === "1";
    const key = !useOriginal && signature?.signedStorageKey ? signature.signedStorageKey : document.storageKey;
    await prisma.documentEvent.create({ data: { documentId, actorId: user.id, kind: useOriginal ? "original_download" : "download" } });
    if (isLocalDocumentStorage()) return new Response(Buffer.from(await readPrivateObject(key, user.id)), {
      headers: { ...headers, "Content-Type": document.contentType, "X-Content-Type-Options": "nosniff", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}` },
    });
    const url = await signPrivateDownload(key, user.id, filename);
    return new NextResponse(null, { status: 302, headers: { ...headers, Location: url } });
  } catch {
    return NextResponse.json({ message: "Arquivo temporariamente indisponível." }, { status: 503, headers });
  }
}
