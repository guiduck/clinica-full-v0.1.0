import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MessageInbox } from "@/components/messages/message-inbox";
import type { MessageInboxView } from "@/types/messages";

const deps = vi.hoisted(() => ({ cancel: vi.fn(), refresh: vi.fn(), compose: vi.fn() }));
vi.mock("@/actions/messages", () => ({ cancelScheduledMessageAction: deps.cancel }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: deps.refresh }) }));
vi.mock("@/components/messageComposer", () => ({ useMessageComposer: () => ({ openMessageComposer: deps.compose }) }));

const inbox: MessageInboxView = { messages: [], scheduled: [{
  id: "message-1", patientId: "patient-1", patientName: "Ana Silva", channel: "whatsapp", purpose: "custom",
  status: "queued", subject: null, body: "Lembrete de teste", templateKey: null, scheduledFor: "2026-12-03T12:00:00Z", lastError: null,
}] };

describe("MessageInbox cancellation feedback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    deps.cancel.mockResolvedValue({ ok: true, message: "Mensagem cancelada." });
  });

  it("requires an explicit confirmation before canceling a queued message", async () => {
    render(<MessageInbox inbox={inbox} initialTab="programadas" />);
    expect(screen.getByText(/Na fila/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar mensagem para Ana Silva" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Cancelar esta mensagem?");
    expect(deps.cancel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Manter mensagem" }));
    expect(deps.cancel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar mensagem para Ana Silva" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar cancelamento" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Mensagem cancelada.");
    expect(deps.cancel).toHaveBeenCalledWith("message-1");
    expect(deps.refresh).toHaveBeenCalledOnce();
  });

  it("keeps a rejected cancellation visible and does not claim success or refresh", async () => {
    deps.cancel.mockResolvedValue({ ok: false, message: "A mensagem já foi processada ou não existe." });
    render(<MessageInbox inbox={inbox} initialTab="programadas" />);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar mensagem para Ana Silva" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar cancelamento" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("A mensagem já foi processada ou não existe.");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(deps.refresh).not.toHaveBeenCalled();
  });

  it("handles transport failures with a recoverable error", async () => {
    deps.cancel.mockRejectedValue(new Error("internal information"));
    render(<MessageInbox inbox={inbox} initialTab="programadas" />);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar mensagem para Ana Silva" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar cancelamento" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível cancelar a mensagem.");
    expect(screen.queryByText("internal information")).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Confirmar cancelamento" })).toBeEnabled());
    expect(deps.refresh).not.toHaveBeenCalled();
  });

  it("does not offer to cancel a message already being processed", () => {
    const processing: MessageInboxView = { ...inbox, scheduled: [{ ...inbox.scheduled[0], status: "processing" }] };
    render(<MessageInbox inbox={processing} initialTab="programadas" />);
    expect(screen.getByText(/Processando envio/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Cancelar mensagem/ })).not.toBeInTheDocument();
  });
});
