import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { DomainError } from "@/lib/errors/domain-errors";

function wrapText(text: string, font: PDFFont, size: number, width: number) {
  const lines: string[] = [];
  for (const paragraph of text.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n")) {
    let line = "";
    for (const character of paragraph) {
      const candidate = line + character;
      if (font.widthOfTextAtSize(candidate, size) > width) {
        const breakAt = line.lastIndexOf(" ");
        if (breakAt > 0) {
          lines.push(line.slice(0, breakAt));
          line = line.slice(breakAt + 1) + character;
        } else {
          lines.push(line);
          line = character;
        }
      } else {
        line = candidate;
      }
    }
    lines.push(line);
  }
  return lines;
}

export async function generateDocumentPdf(input: {
  title: string;
  content: string;
  professionalName: string;
  council: string | null;
  watermark?: Uint8Array;
}) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const title = input.title.normalize("NFC");
  const content = input.content.normalize("NFC");
  const professional = [input.professionalName, input.council].filter(Boolean).join(" — ").normalize("NFC");
  try {
    font.encodeText(`${title}${content.replace(/[\r\n\t]/g, " ")}${professional}`);
  } catch {
    throw new DomainError("VALIDATION", "Remova emojis ou símbolos especiais não suportados pelo PDF.");
  }
  const logo = input.watermark ? await pdf.embedPng(input.watermark) : null;
  const titleLines = wrapText(title, bold, 16, 475);
  const contentLines = wrapText(content, font, 11, 475);
  let page = pdf.addPage([595.28, 841.89]);
  const decorate = () => {
    if (logo) {
      const dimensions = logo.scaleToFit(110, 48);
      page.drawImage(logo, { x: 535 - dimensions.width, y: 775, ...dimensions, opacity: 0.85 });
    }
    wrapText(professional, font, 9, 340).slice(0, 2).forEach((line, index) => {
      page.drawText(line, { x: 60, y: 792 - index * 12, font, size: 9, color: rgb(0.25, 0.3, 0.35) });
    });
    page.drawLine({ start: { x: 60, y: 765 }, end: { x: 535, y: 765 }, color: rgb(0.85, 0.88, 0.88) });
    page.drawText(`Clínica Full • ${pdf.getPageCount()}`, { x: 60, y: 35, font, size: 8, color: rgb(0.4, 0.4, 0.4) });
  };
  decorate();
  let y = 735;
  for (const line of titleLines) {
    page.drawText(line, { x: 60, y, font: bold, size: 16 });
    y -= 21;
  }
  y -= 16;
  for (const line of contentLines) {
    if (y < 65) {
      page = pdf.addPage([595.28, 841.89]);
      decorate();
      y = 735;
    }
    if (pdf.getPageCount() > 100) throw new DomainError("VALIDATION", "O documento excede 100 páginas.");
    if (line) page.drawText(line, { x: 60, y, font, size: 11 });
    y -= 16;
  }
  pdf.setTitle(title);
  pdf.setAuthor(input.professionalName);
  return pdf.save();
}
