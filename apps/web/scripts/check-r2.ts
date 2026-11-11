import { loadEnvConfig } from "@next/env";
import { createStorageKey, discardUncommittedObject, putPrivateObject, readPrivateObject } from "../src/services/storage/r2-storage";
import { getR2Config } from "../src/services/storage/r2-config";

loadEnvConfig(process.cwd());

async function check() {
  if (!getR2Config()) {
    console.error("R2 incompleto: confira R2_ENDPOINT (sem /clients), R2_BUCKET, R2_PREFIX, R2_ACCESS_KEY_ID e R2_SECRET_ACCESS_KEY. .env.local tem prioridade.");
    process.exitCode = 1;
    return;
  }
  const userId = "storage-check";
  const key = createStorageKey({ userId, kind: "images", extension: "png" });
  const bytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lWQAAAAASUVORK5CYII=", "base64");
  let uploaded = false;
  try {
    await putPrivateObject({ key, userId, body: bytes, contentType: "image/png" });
    uploaded = true;
    const received = await readPrivateObject(key, userId);
    if (!Buffer.from(received).equals(bytes)) throw new Error("Payload mismatch");
    console.log("R2 OK: gravação e leitura verificadas. Removendo somente o objeto temporário deste teste.");
  } finally {
    if (uploaded) await discardUncommittedObject(key, userId);
  }
}

check().catch(() => {
  console.error("Falha no teste R2. Confira endpoint, credenciais, permissão Object Read & Write no bucket clients e conectividade. Nenhum segredo foi exibido.");
  process.exitCode = 1;
});
