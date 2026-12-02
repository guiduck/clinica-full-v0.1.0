import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FinanceEntryControls } from "./index";
import type { FinanceEntryView } from "@/types/finance";

const deps = vi.hoisted(() => ({ status: vi.fn(), refresh: vi.fn() }));
vi.mock("@/actions/finance", () => ({ setFinanceEntryStatusAction: deps.status, createFinanceEntryAction: vi.fn(), updateFinanceEntryAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: deps.refresh }) }));
const entry: FinanceEntryView = { id: "entry", appointmentId: null, patientId: null, patientName: "Sem paciente", description: "Material", category: "Materiais", type: "despesa", paymentMethod: "pix", status: "previsto", origin: "manual", valueCents: 1250, date: "2026-12-02T12:00:00Z", dueDate: "2026-12-02T12:00:00Z" };

describe("financial cancellation confirmation", () => {
  beforeEach(() => vi.clearAllMocks());
  it("does not mutate when opening or dismissing the confirmation", () => {
    render(<FinanceEntryControls entry={entry} onEdit={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar lançamento" }));
    expect(screen.getByRole("dialog", { name: "Cancelar lançamento?" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Manter lançamento" }));
    expect(deps.status).not.toHaveBeenCalled();
  });
  it("cancels only after confirmation and refreshes only on success", async () => {
    deps.status.mockResolvedValue({ ok: true, message: "Lançamento cancelado." });
    render(<FinanceEntryControls entry={entry} onEdit={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar lançamento" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar cancelamento" }));
    await waitFor(() => expect(deps.refresh).toHaveBeenCalledOnce());
    const form = deps.status.mock.calls[0][0] as FormData;
    expect(form.get("entryId")).toBe("entry");
    expect(form.get("status")).toBe("cancelado");
  });
  it("keeps a failed cancellation visible and allows retrying", async () => {
    deps.status.mockRejectedValue(new Error("network"));
    render(<FinanceEntryControls entry={entry} onEdit={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar lançamento" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar cancelamento" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível atualizar");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(deps.refresh).not.toHaveBeenCalled();
  });
});
