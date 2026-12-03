import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PatientProfileView } from "@/components/patients/patient-profile-view";

const pushMock = vi.hoisted(() => vi.fn());
const replaceMock = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
}));

const patient = {
  id: "patient-legacy",
  name: "Paciente Legado",
  phone: "(11) 99999-0000",
  email: null,
  cpf: null,
  birthDate: null,
  notes: null,
  whatsappConsent: false,
  emailConsent: false,
  status: "ativo",
  financialComplete: true,
  defaultSessionPriceCents: 18000,
  appointments: [],
};
const generalNotes = { chiefComplaint: "", notes: "", revision: "2026-12-02T12:00:00.000Z" };

function selectTab(name: string) {
  const tab = screen.getByRole("tab", { name });
  fireEvent.mouseDown(tab, { button: 0, ctrlKey: false });
}

describe("PatientProfileView", () => {
  beforeEach(() => {
    pushMock.mockClear();
    replaceMock.mockClear();
  });

  it("keeps the patient tab order with the session workspace and serializes navigation", async () => {
    render(<PatientProfileView patient={patient} generalNotes={generalNotes} />);

    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Geral",
      "Anamnese",
      "Agenda",
      "Prontuário",
      "Financeiro",
      "Documentos",
      "Transcrições e IA",
    ]);

    selectTab("Financeiro");
    await waitFor(() =>
      expect(replaceMock).toHaveBeenCalledWith(
        "/pacientes/patient-legacy?tab=financeiro",
        { scroll: false },
      ),
    );
    expect(screen.getByText("Histórico financeiro")).toBeInTheDocument();
  });

  it("renders incomplete legacy identity safely and preserves contextual links", () => {
    render(<PatientProfileView patient={patient} initialTab="geral" generalNotes={generalNotes} />);

    expect(screen.getAllByText("Não informado")).toHaveLength(4);
    expect(screen.getByText("Nenhum endereço cadastrado.")).toBeInTheDocument();

    selectTab("Agenda");
    expect(screen.getByRole("button", { name: "Agendar sessão" })).toBeEnabled();
    expect(screen.getByText("Agenda do paciente")).toBeInTheDocument();
    expect(screen.queryByText("Horário fixo")).not.toBeInTheDocument();

    selectTab("Financeiro");
    expect(
      screen.getByRole("link", { name: "Dados de pagamento" }),
    ).toHaveAttribute(
      "href",
      "/pacientes/patient-legacy/financeiro?focus=payment",
    );
  });

  it("explains message routing and unavailable archive and identity shortcuts", () => {
    render(<PatientProfileView patient={patient} generalNotes={generalNotes} />);

    fireEvent.click(screen.getByRole("button", { name: "WhatsApp" }));
    expect(screen.getByRole("dialog")).toHaveTextContent(
      "Este atalho não envia mensagens",
    );
    fireEvent.click(screen.getByRole("button", { name: "Entendi" }));

    fireEvent.click(screen.getByRole("button", { name: "Arquivar" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Arquivamento indisponível");
    fireEvent.click(screen.getByRole("button", { name: "Entendi" }));

    fireEvent.click(screen.getByRole("button", { name: "Editar paciente" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Edição cadastral indisponível neste atalho");
  });
});
