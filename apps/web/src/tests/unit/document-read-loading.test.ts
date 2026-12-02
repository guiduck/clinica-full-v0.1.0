import { describe, expect, it, vi } from "vitest";

const database = vi.hoisted(() => ({ patientDocument: { findMany: vi.fn() } }));
vi.mock("@/lib/prisma", () => ({ prisma: database }));
// Reproduce an unavailable native dependency in a standalone image. Reads must still load.
vi.mock("sharp", () => { throw new Error("Native image processor unavailable"); });

describe("document reads without native image processing", () => {
  it("loads document actions and lists metadata without initializing sharp", async () => {
    const { listPatientDocuments } = await import("@/services/documents/patient-documents");
    await import("@/services/documents/document-signatures");
    await import("@/services/storage/watermark");
    database.patientDocument.findMany.mockResolvedValueOnce([{
      id: "doc", title: "Contrato", contentType: "application/pdf", sizeBytes: 100,
      createdAt: new Date("2026-12-02T12:00:00Z"), version: 1, rootId: "root",
      encryptedSource: "private-source", archivedAt: null, events: [], signatureRequest: null,
    }]);
    const [document] = await listPatientDocuments("owner", "patient");
    expect(database.patientDocument.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: "owner", patientId: "patient" } }));
    expect(document).toMatchObject({ id: "doc", editable: true, signed: false, awaitingSignature: false });
    expect(document).not.toHaveProperty("encryptedSource");
  });

  it("loads the finance receipt list without the native image processor", async () => {
    const { listIssuedReceipts } = await import("@/services/documents/document-receipts");
    database.patientDocument.findMany.mockResolvedValueOnce([]);
    await expect(listIssuedReceipts("owner")).resolves.toEqual([]);
    expect(database.patientDocument.findMany).toHaveBeenLastCalledWith(expect.objectContaining({ where: { userId: "owner", archivedAt: null, events: { some: { kind: "receipt_issued" } } } }));
  });
});
