import { randomUUID } from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { DomainError } from "@/lib/errors/domain-errors";
import { getR2Config } from "./r2-config";
import { discardLocalPrivateObject, isLocalDocumentStorage, putLocalPrivateObject, readLocalPrivateObject } from "./local-private-storage";

export function isDocumentStorageConfigured() {
  if (process.env.DOCUMENT_STORAGE_DRIVER === "local") return isLocalDocumentStorage();
  return Boolean(getR2Config());
}

function connection() {
  const config = getR2Config();
  if (!config) throw new DomainError("CONFIGURATION", "O armazenamento de arquivos ainda não está configurado.");
  return {
    config,
    client: new S3Client({
      region: "auto",
      endpoint: config.endpoint,
      credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
      forcePathStyle: true,
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    }),
  };
}

export function createStorageKey(input: {
  userId: string;
  patientId?: string;
  kind: "documents" | "images" | "audio";
  extension: "pdf" | "png" | "jpg" | "bin";
}) {
  if ((input.kind === "audio") !== (input.extension === "bin")) throw new DomainError("VALIDATION", "Formato de arquivo privado inválido.");
  const prefix = isLocalDocumentStorage() ? "clinica-full" : getR2Config()?.prefix ?? "clinica-full";
  const parts = [input.userId, input.patientId].filter((value) => value !== undefined);
  if (parts.some((part) => !/^[a-zA-Z0-9_-]+$/.test(part!))) {
    throw new DomainError("VALIDATION", "Identificador de arquivo inválido.");
  }
  return [prefix, input.kind, ...parts, `${randomUUID()}.${input.extension}`].join("/");
}

function assertOwnedKey(key: string, userId: string, prefix: string) {
  const isOwned = ["documents", "images", "audio"].some((kind) => key.startsWith(`${prefix}/${kind}/${userId}/`));
  if (!isOwned || key.split("/").some((part) => part === ".." || part === ".") || key.includes("\\")) {
    throw new DomainError("NOT_FOUND", "Arquivo não encontrado.");
  }
}

export async function putPrivateObject(input: {
  key: string;
  userId: string;
  body: Uint8Array;
  contentType: string;
}) {
  if (isLocalDocumentStorage()) return putLocalPrivateObject(input.key, input.userId, input.body);
  if (process.env.DOCUMENT_STORAGE_DRIVER === "local") throw new DomainError("CONFIGURATION", "O armazenamento local é exclusivo de desenvolvimento. Configure R2 para produção.");
  const { config, client } = connection();
  assertOwnedKey(input.key, input.userId, config.prefix);
  await client.send(new PutObjectCommand({
    Bucket: config.bucket,
    Key: input.key,
    Body: input.body,
    ContentType: input.contentType,
    ContentLength: input.body.byteLength,
    CacheControl: "private, no-store",
  }));
}

export async function readPrivateObject(key: string, userId: string) {
  if (isLocalDocumentStorage()) return readLocalPrivateObject(key, userId);
  const { config, client } = connection();
  assertOwnedKey(key, userId, config.prefix);
  const result = await client.send(new GetObjectCommand({ Bucket: config.bucket, Key: key }));
  if (!result.Body) throw new DomainError("NOT_FOUND", "Arquivo não encontrado.");
  return result.Body.transformToByteArray();
}

export async function signPrivateDownload(key: string, userId: string, filename: string) {
  const { config, client } = connection();
  assertOwnedKey(key, userId, config.prefix);
  const safeName = filename.replace(/[\r\n"\\/]/g, "_");
  return getSignedUrl(client, new GetObjectCommand({
    Bucket: config.bucket,
    Key: key,
    ResponseContentDisposition: `attachment; filename="download"; filename*=UTF-8''${encodeURIComponent(safeName)}`,
    ResponseCacheControl: "private, no-store",
  }), { expiresIn: 60 });
}

// Used only to compensate an upload when its database write fails.
export async function discardUncommittedObject(key: string, userId: string) {
  if (isLocalDocumentStorage()) return discardLocalPrivateObject(key, userId);
  const { config, client } = connection();
  assertOwnedKey(key, userId, config.prefix);
  await client.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: key }));
}
