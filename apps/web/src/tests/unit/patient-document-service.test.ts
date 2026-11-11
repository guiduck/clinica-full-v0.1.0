import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveGeneratedDocument } from "@/services/documents/patient-documents";
const database = vi.hoisted(() => ({
  patient: { findFirst: vi.fn() },
  user: { findUniqueOrThrow: vi.fn() },
  userWatermark: { findUnique: vi.fn() },
  patientDocument: { create: vi.fn() },
}));
const put = vi.hoisted(() => vi.fn());
const discard = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ prisma: database }));
vi.mock("@/services/documents/document-pdf", () => ({ generateDocumentPdf: vi.fn().mockResolvedValue(new Uint8Array([1, 2])) }));
vi.mock("@/services/storage/r2-storage", () => ({
  createStorageKey: () => "clinica-full/documents/user-a/patient-a/file.pdf",
  putPrivateObject: put, discardUncommittedObject: discard, readPrivateObject: vi.fn(),
}));

describe("patient document persistence", () => {
  beforeEach(() => {
    vi.stubEnv("SENSITIVE_DATA_ENCRYPTION_KEY", "a".repeat(64));
    vi.clearAllMocks();
    database.patient.findFirst.mockResolvedValue({ id: "patient-a" });
    database.user.findUniqueOrThrow.mockResolvedValue({ name: "Dra. Ana", council: null });
    database.userWatermark.findUnique.mockResolvedValue(null);
    put.mockResolvedValue(undefined);
    discard.mockResolvedValue(undefined);
  });
  it("checks patient ownership before uploading any content", async () => {
    database.patient.findFirst.mockResolvedValue(null);
    await expect(saveGeneratedDocument("user-a", { patientId: "patient-b", title: "Atestado", content: "Texto" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(put).not.toHaveBeenCalled();
  });
  it("compensates the uploaded object when metadata fails to persist", async () => {
    database.patientDocument.create.mockRejectedValue(new Error("database unavailable"));
    await expect(saveGeneratedDocument("user-a", { patientId: "patient-a", title: "Atestado", content: "Texto" })).rejects.toThrow("database unavailable");
    expect(put).toHaveBeenCalledOnce();
    expect(discard).toHaveBeenCalledWith("clinica-full/documents/user-a/patient-a/file.pdf", "user-a");
  });
});
