import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/patient-documents/[documentId]/route";

const currentUser = vi.hoisted(() => vi.fn());
const find = vi.hoisted(() => vi.fn());
const sign = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/session", () => ({ getCurrentUser: currentUser }));
vi.mock("@/lib/prisma", () => ({ prisma: { patientDocument: { findFirst: find }, documentSignatureRequest: { findUnique: vi.fn().mockResolvedValue(null) }, documentEvent: { create: vi.fn() } } }));
vi.mock("@/services/storage/r2-storage", () => ({ signPrivateDownload: sign }));
const context = { params: Promise.resolve({ documentId: "document-1" }) };

describe("private document download", () => {
  beforeEach(() => vi.clearAllMocks());

  it("does not look up or sign a document without a session", async () => {
    currentUser.mockResolvedValue(null);
    const response = await GET(new Request("https://example.com/api/patient-documents/document-1"), context);
    expect(response.status).toBe(401);
    expect(find).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();
  });

  it("returns 404 for unknown or foreign documents without issuing a signed URL", async () => {
    currentUser.mockResolvedValue({ id: "owner" });
    find.mockResolvedValue(null);
    const response = await GET(new Request("https://example.com/api/patient-documents/document-1"), context);
    expect(find).toHaveBeenCalledWith({ where: { id: "document-1", userId: "owner" } });
    expect(response.status).toBe(404);
    expect(sign).not.toHaveBeenCalled();
  });

  it("redirects an authorized download without caching its signed URL", async () => {
    currentUser.mockResolvedValue({ id: "owner" });
    find.mockResolvedValue({ storageKey: "private-key", title: "Atestado", contentType: "application/pdf" });
    sign.mockResolvedValue("https://test.r2.cloudflarestorage.com/signed");
    const response = await GET(new Request("https://example.com/api/patient-documents/document-1"), context);
    expect(response.status).toBe(302);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(sign).toHaveBeenCalledWith("private-key", "owner", "Atestado.pdf");
  });
});
