import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { generateDocumentPdf } from "@/services/documents/document-pdf";
import { hasRasterSignature } from "@/utils/validators/patient-document";

describe("document PDF", () => {
  it("generates a real paginated PDF with accents and a watermark", async () => {
    const watermark = await sharp({ create: { width: 10, height: 10, channels: 4, background: "#008877" } }).png().toBuffer();
    const bytes = await generateDocumentPdf({
      title: "Encaminhamento psicológico", content: "Atenção à saúde.\n".repeat(80),
      professionalName: "Dra. Júlia", council: "CRP 01/12345", watermark,
    });
    expect(Buffer.from(bytes).subarray(0, 5).toString()).toBe("%PDF-");
    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBeGreaterThan(1);
    expect(document.getTitle()).toBe("Encaminhamento psicológico");
  });
  it("rejects unsupported characters explicitly instead of losing content", async () => {
    await expect(generateDocumentPdf({ title: "Teste", content: "Bom dia 😀", professionalName: "Dra. Ana", council: null })).rejects.toMatchObject({ code: "VALIDATION" });
  });
  it("does not trust an SVG or renamed arbitrary file as a PNG", () => {
    expect(hasRasterSignature(Buffer.from("<svg></svg>"), "image/png")).toBe(false);
  });
});
