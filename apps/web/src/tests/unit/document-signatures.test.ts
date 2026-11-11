import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSigningRequest, requireVerifiedSigning, sendSigningCode, signDocument, verifySigningCode } from "@/services/documents/document-signatures";
import { sha256 } from "@/services/documents/document-integrity";
import { appendSignaturePdf } from "@/services/documents/signed-pdf";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { generateDocumentPdf } from "@/services/documents/document-pdf";
import { LEGAL_VERSION, SIGNATURE_CONSENT } from "@/constants/legal";

const database = vi.hoisted(() => ({ documentSignatureRequest: { findUnique: vi.fn(), updateMany: vi.fn() } }));
const storage = vi.hoisted(() => ({ read: vi.fn(), put: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: database }));
vi.mock("@/services/email/email-sender", () => ({ sendTransactionalEmail: vi.fn() }));
vi.mock("@/services/storage/r2-storage", () => ({ readPrivateObject: storage.read, putPrivateObject: storage.put, createStorageKey: vi.fn(), discardUncommittedObject: vi.fn() }));

describe("document signing authorization and integrity", () => {
  const token = "t".repeat(43);
  const secret = "verification-secret";
  const record = () => ({ id: "request", tokenHash: sha256(token), documentId: "doc", signerName: "Ana Silva", signerEmail: "ana@example.invalid", expiresAt: new Date(Date.now() + 600_000), revokedAt: null, signedAt: null, verificationHash: sha256(secret), verifiedAt: new Date(), codeHash: sha256("request:123456"), codeExpiresAt: new Date(Date.now() + 600_000), document: { id: "doc", userId: "owner", patientId: "patient", sha256: sha256("original"), storageKey: "private-key", version: 1 } });
  beforeEach(() => { vi.clearAllMocks(); database.documentSignatureRequest.findUnique.mockResolvedValue(record()); database.documentSignatureRequest.updateMany.mockResolvedValue({ count: 1 }); });
  afterEach(() => vi.unstubAllEnvs());
  it("rejects malformed, revoked and expired links before access", async () => {
    await expect(getSigningRequest("short")).rejects.toMatchObject({ code: "INVALID_TOKEN" });
    expect(database.documentSignatureRequest.findUnique).not.toHaveBeenCalled();
    database.documentSignatureRequest.findUnique.mockResolvedValue({ ...record(), revokedAt: new Date() });
    await expect(getSigningRequest(token)).rejects.toMatchObject({ code: "INVALID_TOKEN" });
    database.documentSignatureRequest.findUnique.mockResolvedValue({ ...record(), expiresAt: new Date(0) });
    await expect(getSigningRequest(token)).rejects.toMatchObject({ code: "INVALID_TOKEN" });
  });
  it("requires a matching, short-lived verified session", () => {
    const request = record() as unknown as Awaited<ReturnType<typeof getSigningRequest>>;
    expect(() => requireVerifiedSigning(request)).toThrow();
    expect(() => requireVerifiedSigning(request, "wrong")).toThrow();
    expect(() => requireVerifiedSigning({ ...request, verifiedAt: new Date(Date.now() - 601_000) }, secret)).toThrow();
    expect(() => requireVerifiedSigning(request, secret)).not.toThrow();
  });
  it("counts wrong OTP attempts and does not issue a verification secret", async () => {
    await expect(verifySigningCode(token, "000000")).rejects.toMatchObject({ code: "INVALID_TOKEN" });
    expect(database.documentSignatureRequest.updateMany).toHaveBeenCalledOnce();
    expect(database.documentSignatureRequest.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ codeAttempts: { lt: 5 } }), data: { codeAttempts: { increment: 1 } } }));
  });
  it("rejects consumed codes and enforces email send cooldown atomically", async () => {
    database.documentSignatureRequest.updateMany.mockResolvedValue({ count: 0 });
    await expect(verifySigningCode(token, "123456")).rejects.toMatchObject({ code: "INVALID_TOKEN" });
    await expect(sendSigningCode(token)).rejects.toMatchObject({ code: "VALIDATION" });
  });
  it("never writes a signed PDF if the original bytes have changed", async () => {
    storage.read.mockResolvedValue(Buffer.from("modified"));
    await expect(signDocument(token, secret, { signerName: "Ana Silva", accepted: true, signature: "data:image/png;base64,YWJj" }, { ip: null, userAgent: "test" })).rejects.toMatchObject({ code: "VALIDATION" });
    expect(storage.put).not.toHaveBeenCalled();
  });
  it("requires explicit consent before reading the original", async () => {
    await expect(signDocument(token, secret, { signerName: "Ana Silva", accepted: false, signature: "data:image/png;base64,YWJj" }, { ip: null, userAgent: "test" })).rejects.toThrow();
    expect(storage.read).not.toHaveBeenCalled();
  });
  it("preserves the complete original PDF and appends an evidence page", async () => {
    const original = await generateDocumentPdf({ title: "Contrato", content: "Texto do contrato.\n".repeat(90), professionalName: "Profissional", council: "CRP 01/123" });
    const signature = await sharp({ create: { width: 300, height: 100, channels: 4, background: "#223344" } }).png().toBuffer();
    const result = await appendSignaturePdf(original, signature, {
      requestId: "request", documentId: "doc", version: 2, signerName: "Ana Silva", signerEmail: "ana@example.invalid",
      signedAt: "2026-11-11T15:00:00.000Z", ip: null, userAgent: "test", originalSha256: sha256(original),
      consent: SIGNATURE_CONSENT, consentVersion: LEGAL_VERSION, verification: "email_otp",
    });
    expect((await PDFDocument.load(result)).getPageCount()).toBe((await PDFDocument.load(original)).getPageCount() + 1);
    expect(sha256(result)).not.toBe(sha256(original));
  });
});
