import { beforeEach, describe, expect, it, vi } from "vitest";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { createStorageKey, putPrivateObject, signPrivateDownload } from "@/services/storage/r2-storage";

const send = vi.hoisted(() => vi.fn());
const sign = vi.hoisted(() => vi.fn());
vi.mock("@/services/storage/r2-config", () => ({ getR2Config: () => ({
  endpoint: "https://test.r2.cloudflarestorage.com", bucket: "clients", prefix: "clinica-full", accessKeyId: "test", secretAccessKey: "test",
}) }));
vi.mock("@aws-sdk/client-s3", async (original) => ({
  ...await original<typeof import("@aws-sdk/client-s3")>(),
  S3Client: vi.fn().mockImplementation(() => ({ send })),
}));
vi.mock("@aws-sdk/s3-request-presigner", () => ({ getSignedUrl: sign }));

describe("private R2 storage", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it("never signs another user's key or keys outside clinica-full", async () => {
    for (const key of ["clinica-full/documents/user-b/file.pdf", "tratti/documents/user-a/file.pdf", "clinica-full/images/user-a/../other.png"]) {
      await expect(signPrivateDownload(key, "user-a", "Atestado.pdf")).rejects.toMatchObject({ code: "NOT_FOUND" });
    }
    expect(sign).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("puts private objects with generated IDs and no patient names in keys", async () => {
    send.mockResolvedValue({});
    const key = createStorageKey({ userId: "user-a", patientId: "patient-a", kind: "documents", extension: "pdf" });
    await putPrivateObject({ key, userId: "user-a", body: new Uint8Array([1, 2]), contentType: "application/pdf" });
    expect(key).toMatch(/^clinica-full\/documents\/user-a\/patient-a\/[a-f\d-]+\.pdf$/);
    expect(send.mock.calls[0]?.[0]).toBeInstanceOf(PutObjectCommand);
    expect(send.mock.calls[0]?.[0].input).toMatchObject({ Bucket: "clients", Key: key, ContentType: "application/pdf", CacheControl: "private, no-store" });
  });

  it("signs only a 60-second download with no-store disposition", async () => {
    sign.mockResolvedValue("signed-url");
    await expect(signPrivateDownload("clinica-full/documents/user-a/file.pdf", "user-a", "Laudo de Ana.pdf")).resolves.toBe("signed-url");
    expect(sign.mock.calls[0]?.[1]).toBeInstanceOf(GetObjectCommand);
    expect(sign.mock.calls[0]?.[2]).toEqual({ expiresIn: 60 });
    expect(sign.mock.calls[0]?.[1].input.ResponseCacheControl).toBe("private, no-store");
  });
});
