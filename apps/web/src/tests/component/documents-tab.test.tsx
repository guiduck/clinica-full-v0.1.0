import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PatientDocumentsTab } from "@/components/patients/patient-documents-tab";
import { savePatientDocumentAction } from "@/actions/documents";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

describe("PatientDocumentsTab", () => {
  beforeEach(() => vi.clearAllMocks());
  it("saves a real PDF draft and exposes the persisted download only after success", async () => {
    vi.mocked(savePatientDocumentAction).mockResolvedValue({ ok: true, documentId: "doc-1", message: "PDF salvo com sucesso." });
    render(<PatientDocumentsTab patientName="Ana Teste" patientId="patient-1" storageReady />);
    fireEvent.click(screen.getByRole("button", { name: /Declaração/ }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar PDF" }));
    await waitFor(() => expect(screen.getByRole("link", { name: "Baixar PDF salvo" })).toHaveAttribute("href", "/api/patient-documents/doc-1"));
    expect(savePatientDocumentAction).toHaveBeenCalledWith(expect.objectContaining({ patientId: "patient-1", title: "Declaração" }));
  });

  it("keeps the draft and shows the error when storage rejects the PDF", async () => {
    vi.mocked(savePatientDocumentAction).mockResolvedValue({ ok: false, message: "Não foi possível salvar o PDF." });
    render(<PatientDocumentsTab patientName="Ana Teste" patientId="patient-1" storageReady />);
    fireEvent.click(screen.getByRole("button", { name: /Declaração/ }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar PDF" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível salvar o PDF."));
    expect(screen.getByLabelText("Conteúdo do documento")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Baixar PDF salvo" })).not.toBeInTheDocument();
  });

  it("keeps the editable preview when storage is unavailable and reports the real limitation", () => {
    render(<PatientDocumentsTab patientName="Ana Teste" />);
    fireEvent.click(screen.getByRole("button", { name: /Declaração/ }));
    expect((screen.getByLabelText("Conteúdo do documento") as HTMLTextAreaElement).value).toContain("Ana Teste");
    fireEvent.click(screen.getByRole("button", { name: "Pré-visualizar" }));
    expect(screen.getByText(/Declaro, para os devidos fins/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Salvar PDF" }));
    expect(screen.getByRole("alert")).toHaveTextContent("O armazenamento precisa ser configurado");
    expect(savePatientDocumentAction).not.toHaveBeenCalled();
  });

  it("disables upload without storage and shows signature controls only for persisted PDFs", () => {
    render(<PatientDocumentsTab patientName="Ana Teste" />);
    expect(screen.getByRole("button", { name: "Selecionar arquivo" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /Contrato/ }));
    expect(screen.queryByRole("button", { name: "Assinar" })).not.toBeInTheDocument();
  });
});
