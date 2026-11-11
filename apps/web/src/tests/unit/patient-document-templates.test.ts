import { describe, expect, it } from "vitest";
import { patientDocumentTemplates } from "@/constants/patient-document-templates";

describe("patient document templates", () => {
  it("provides initial content for every document offered in the patient tab", () => {
    expect(patientDocumentTemplates.map((template) => template.key)).toEqual([
      "atestado",
      "laudo",
      "encaminhamento",
      "receituario",
      "pedido",
      "contrato",
      "consentimento",
    ]);
    for (const template of patientDocumentTemplates) {
      const content = template.createContent({ patientName: "Ana Teste", date: "21/10/2026" });
      expect(content).toContain("Ana Teste");
      expect(content).toContain("21/10/2026");
      expect(content.length).toBeGreaterThan(150);
    }
  });
});
