import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { readPrivateObject } from "@/services/storage/r2-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401, headers });
  const watermark = await prisma.userWatermark.findUnique({ where: { userId: user.id } });
  if (!watermark) return new Response(null, { status: 404, headers });
  try {
    const bytes = await readPrivateObject(watermark.storageKey, user.id);
    return new Response(Buffer.from(bytes), { headers: { ...headers, "Content-Type": "image/png" } });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
