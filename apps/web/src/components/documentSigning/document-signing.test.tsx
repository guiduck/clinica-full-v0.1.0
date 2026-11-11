import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DocumentSigning } from "@/components/documentSigning";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/actions/document-signing", () => ({ sendDocumentCodeAction: vi.fn(), verifyDocumentCodeAction: vi.fn(), signPatientDocumentAction: vi.fn() }));
const input = { token: "t".repeat(43), verified: true, signed: false, signerName: "Ana Silva", maskedEmail: "a***@example.invalid", title: "Contrato", version: 1, originalHash: "a".repeat(64) };

describe("DocumentSigning", () => {
  it("does not expose a PDF or signature controls before identity verification", () => {
    render(<DocumentSigning {...input} verified={false} />);
    expect(screen.queryByTitle("PDF do documento para leitura")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar código por e-mail" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Concordar e assinar documento" })).not.toBeInTheDocument();
  });
  it("requires an explicit drawn signature and reloads the PDF after completion", () => {
    const view = render(<DocumentSigning {...input} />);
    const original = screen.getByTitle("PDF do documento para leitura").getAttribute("src");
    expect(screen.getByRole("button", { name: "Concordar e assinar documento" })).toBeDisabled();
    view.rerender(<DocumentSigning {...input} signed />);
    expect(screen.getByTitle("PDF do documento para leitura").getAttribute("src")).not.toBe(original);
    expect(screen.getByRole("link", { name: "Abrir e baixar cópia assinada" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Concordar e assinar documento" })).not.toBeInTheDocument();
  });
});
