import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { DomainError } from "@/lib/errors/domain-errors";

export function isLocalDocumentStorage() {
  return process.env.NODE_ENV !== "production" && process.env.DOCUMENT_STORAGE_DRIVER === "local";
}

function ownedPath(key: string, userId: string) {
  const root = resolve(process.cwd(), ".data", "private-files");
  const target = resolve(root, ...key.split("/"));
  const valid = /^clinica-full\/(?:(?:documents|images)\/[a-zA-Z0-9_-]+\/(?:[a-zA-Z0-9_-]+\/)?[a-zA-Z0-9_-]+\.(?:pdf|png|jpg)|audio\/[a-zA-Z0-9_-]+\/(?:[a-zA-Z0-9_-]+\/)?[a-zA-Z0-9_-]+\.bin)$/.test(key);
  if (!isLocalDocumentStorage() || !valid || key.split("/")[2] !== userId || !target.startsWith(root + sep)) throw new DomainError("NOT_FOUND", "Arquivo não encontrado.");
  return target;
}

export async function putLocalPrivateObject(key: string, userId: string, body: Uint8Array) {
  const target = ownedPath(key, userId);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, body, { flag: "wx", mode: 0o600 });
}
export function readLocalPrivateObject(key: string, userId: string) { return readFile(ownedPath(key, userId)); }
export function discardLocalPrivateObject(key: string, userId: string) { return unlink(ownedPath(key, userId)); }
