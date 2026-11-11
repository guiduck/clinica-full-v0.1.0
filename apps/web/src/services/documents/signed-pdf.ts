import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export type SignatureEvidence = {
  requestId: string; documentId: string; version: number; signerName: string; signerEmail: string;
  signedAt: string; ip: string | null; userAgent: string; originalSha256: string;
  consent: string; consentVersion: string; verification: string;
};

// The evidence page identifies the original bytes. The final PDF hash is stored separately,
// since embedding a file's own hash in those same bytes is circular.
export async function appendSignaturePdf(original: Uint8Array, signature: Uint8Array, evidence: SignatureEvidence) {
  const pdf = await PDFDocument.load(original);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const image = await pdf.embedPng(signature);
  const page = pdf.addPage([595.28, 841.89]);
  const clean = (value: string) => [...value.normalize("NFC")].map((character) => {
    try { font.encodeText(character); return character; } catch { return "?"; }
  }).join("");
  let y = 785;
  const draw = (text: string, heading = false) => {
    const size = heading ? 16 : 10;
    let line = "";
    for (const character of clean(text)) {
      if (font.widthOfTextAtSize(line + character, size) > 475) {
        page.drawText(line, { x: 60, y, size, font: heading ? bold : font });
        y -= 15; line = "";
      }
      line += character;
    }
    page.drawText(line, { x: 60, y, size, font: heading ? bold : font });
    y -= heading ? 32 : 23;
  };
  draw("Registro de assinatura eletrônica simples", true);
  draw(`Signatário: ${evidence.signerName}`);
  draw(`Contato autenticado por código: ${evidence.signerEmail}`);
  draw(`Data/hora UTC: ${evidence.signedAt}`);
  draw(`Data/hora de Brasília: ${new Date(evidence.signedAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`);
  draw(`IP informado pela infraestrutura: ${evidence.ip ?? "não disponível"}`);
  draw(`Navegador: ${evidence.userAgent.slice(0, 200)}`);
  draw(`Documento: ${evidence.documentId} - versão ${evidence.version}`);
  draw(`Solicitação: ${evidence.requestId}`);
  draw(`SHA-256 do PDF original: ${evidence.originalSha256}`);
  draw(`Aceite registrado (versão ${evidence.consentVersion}):`);
  draw(evidence.consent);
  y -= 18;
  const dimensions = image.scaleToFit(340, 100);
  page.drawImage(image, { x: 60, y: y - dimensions.height, ...dimensions });
  page.drawLine({ start: { x: 60, y: y - dimensions.height - 8 }, end: { x: 400, y: y - dimensions.height - 8 }, color: rgb(0.6, 0.65, 0.65) });
  page.drawText("Sem certificado ICP-Brasil. Preserve o arquivo original e este registro.", { x: 60, y: 40, font, size: 8 });
  return pdf.save();
}
