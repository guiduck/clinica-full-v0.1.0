import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PatientGeneralNotes } from "./index";

const deps = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock("@/actions/patient-general-notes", () => ({ savePatientGeneralNotesAction: deps.save }));
const initialValue = { chiefComplaint: "Queixa anterior", notes: "Nota anterior", revision: "2026-12-02T12:00:00.000Z" };

describe("PatientGeneralNotes", () => {
  beforeEach(() => { vi.clearAllMocks(); });
  it("loads both persisted fields, reports dirty state and advances the committed revision", async () => {
    const onDirtyChange = vi.fn();
    deps.save.mockImplementation(async (_id, input) => ({ ok: true, message: "Dados salvos.", data: { ...input, revision: "2026-12-02T12:01:00.000Z" } }));
    render(<PatientGeneralNotes patientId="patient" initialValue={initialValue} onDirtyChange={onDirtyChange} />);
    expect(screen.getByLabelText("Queixa principal")).toHaveValue(initialValue.chiefComplaint);
    expect(screen.getByLabelText("Notas internas")).toHaveValue(initialValue.notes);
    expect(screen.getByRole("button", { name: "Salvar queixa e notas" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Notas internas"), { target: { value: "Nota alterada" } });
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(true));
    fireEvent.click(screen.getByRole("button", { name: "Salvar queixa e notas" }));
    await screen.findByText("Sem alterações pendentes");
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false));
    fireEvent.change(screen.getByLabelText("Queixa principal"), { target: { value: "Nova queixa" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar queixa e notas" }));
    await waitFor(() => expect(deps.save).toHaveBeenLastCalledWith("patient", expect.objectContaining({ chiefComplaint: "Nova queixa", revision: "2026-12-02T12:01:00.000Z" })));
  });

  it("keeps unsaved content and dirty state after a conflict", async () => {
    const onDirtyChange = vi.fn();
    deps.save.mockResolvedValue({ ok: false, message: "Os dados foram alterados em outro lugar. Copie suas alterações e recarregue." });
    render(<PatientGeneralNotes patientId="patient" initialValue={initialValue} onDirtyChange={onDirtyChange} />);
    fireEvent.change(screen.getByLabelText("Queixa principal"), { target: { value: "Rascunho preservado" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar queixa e notas" }));
    await screen.findByText(/Copie suas alterações/);
    expect(screen.getByLabelText("Queixa principal")).toHaveValue("Rascunho preservado");
    expect(screen.getByText("Alterações não salvas")).toBeInTheDocument();
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
  });

  it("disables inputs during a save so a response cannot overwrite newer typing", async () => {
    let finish!: (value: unknown) => void;
    deps.save.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    render(<PatientGeneralNotes patientId="patient" initialValue={initialValue} />);
    fireEvent.change(screen.getByLabelText("Notas internas"), { target: { value: "Nova nota" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar queixa e notas" }));
    await screen.findByRole("button", { name: "Salvando…" });
    expect(screen.getByLabelText("Notas internas")).toBeDisabled();
    await act(async () => { finish({ ok: false, message: "Tente novamente." }); });
    expect(screen.getByLabelText("Notas internas")).toBeEnabled();
    expect(screen.getByLabelText("Notas internas")).toHaveValue("Nova nota");
  });

  it("validates the shared character limit and preserves content after unexpected failure", async () => {
    deps.save.mockRejectedValue(new Error("private error"));
    render(<PatientGeneralNotes patientId="patient" initialValue={initialValue} />);
    fireEvent.change(screen.getByLabelText("Notas internas"), { target: { value: "x".repeat(10_001) } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar queixa e notas" }));
    await screen.findByText("As notas internas devem ter no máximo 10.000 caracteres.");
    expect(deps.save).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Notas internas"), { target: { value: "Conteúdo preservado" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar queixa e notas" }));
    await screen.findByText("Não foi possível salvar agora. Suas alterações continuam nesta tela.");
    expect(screen.getByLabelText("Notas internas")).toHaveValue("Conteúdo preservado");
    expect(screen.queryByText("private error")).not.toBeInTheDocument();
  });

  it("does not carry another patient's draft when the patient changes", () => {
    const view = render(<PatientGeneralNotes patientId="first" initialValue={initialValue} />);
    fireEvent.change(screen.getByLabelText("Notas internas"), { target: { value: "Rascunho do primeiro" } });
    view.rerender(<PatientGeneralNotes patientId="second" initialValue={{ ...initialValue, notes: "Nota do segundo" }} />);
    expect(screen.getByLabelText("Notas internas")).toHaveValue("Nota do segundo");
    expect(screen.getByText("Sem alterações pendentes")).toBeInTheDocument();
  });
});
