import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/errors/domain-errors";
import { watermarkFileSchema, hasRasterSignature } from "@/utils/validators/patient-document";
import { createStorageKey, discardUncommittedObject, putPrivateObject } from "./r2-storage";

export async function saveWatermark(userId: string, file: File) {
  const parsed = watermarkFileSchema.safeParse({ size: file.size, type: file.type });
  if (!parsed.success) throw new DomainError("VALIDATION", "Escolha uma imagem PNG ou JPG com até 2 MB.");
  let bytes: Buffer;
  try {
    const source = Buffer.from(await file.arrayBuffer());
    if (!hasRasterSignature(source, file.type)) throw new Error("Invalid image signature");
    const { default: sharp } = await import("sharp");
    bytes = await sharp(source, { limitInputPixels: 16_000_000 })
      .rotate().resize(1200, 600, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
  } catch {
    throw new DomainError("VALIDATION", "Imagem inválida ou maior que 16 megapixels.");
  }
  const storageKey = createStorageKey({ userId, kind: "images", extension: "png" });
  await putPrivateObject({ key: storageKey, userId, body: bytes, contentType: "image/png" });
  try {
    return await prisma.userWatermark.upsert({
      where: { userId }, create: { userId, storageKey }, update: { storageKey },
    });
  } catch (error) {
    await discardUncommittedObject(storageKey, userId).catch(() => undefined);
    throw error;
  }
}
