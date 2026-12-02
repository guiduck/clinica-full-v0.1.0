import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WhatsAppAssistantSettings, type AssistantSettingsView } from "./index";

const actions = vi.hoisted(() => ({ pair: vi.fn(), check: vi.fn(), disable: vi.fn(), refresh: vi.fn() }));
vi.mock("@/actions/whatsapp-assistant", () => ({ pairWhatsAppAssistantAction: actions.pair, checkWhatsAppAssistantAction: actions.check, disableWhatsAppAssistantAction: actions.disable }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: actions.refresh }) }));

const initial: AssistantSettingsView = { enabled: false, verified: false, phone: null, jobs: [], twilioReady: true, aiReady: true };
const pairing = { sender: "whatsapp:+15673812105", message: "VINCULAR ABCDEF0123456789ABCD", expiresAt: new Date(Date.now() + 10 * 60_000).toISOString() };

function openPhoneStep() {
  fireEvent.click(screen.getByRole("button", { name: "Vincular meu WhatsApp" }));
  fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
}

async function generateCode() {
  openPhoneStep();
  fireEvent.change(screen.getByLabelText("Seu WhatsApp pessoal com DDD"), { target: { value: "11999999999" } });
  fireEvent.click(screen.getByRole("checkbox", { name: /Quero ativar o assistente/ }));
  fireEvent.click(screen.getByRole("button", { name: "Gerar mensagem de confirmação" }));
  await screen.findByText(pairing.message);
  await screen.findByRole("button", { name: "Já enviei, verificar vínculo" });
}

describe("guided WhatsApp pairing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    actions.pair.mockResolvedValue({ ok: true, pairing, message: "Envie o código" });
    actions.check.mockResolvedValue({ ok: true, enabled: false, verified: false, phone: null });
    actions.disable.mockResolvedValue({ ok: true, message: "Assistente desativado e rascunho descartado." });
  });

  it("explains the one-time ownership check in a modal before asking for a phone", () => {
    render(<WhatsAppAssistantSettings state={initial} />);
    expect(screen.queryByLabelText("Seu WhatsApp pessoal com DDD")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Vincular meu WhatsApp" }));
    const dialog = screen.getByRole("dialog", { name: "Vincular seu WhatsApp" });
    expect(within(dialog).getByText(/Seus pacientes não precisam/)).toBeInTheDocument();
    expect(within(dialog).getByRole("list", { name: "Etapas para vincular seu WhatsApp" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(screen.getByLabelText("Seu WhatsApp pessoal com DDD")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(screen.getByText("Seu número precisa ser confirmado")).toBeInTheDocument();
    expect(actions.pair).not.toHaveBeenCalled();
  });

  it("validates the phone and consent before requesting any code", async () => {
    render(<WhatsAppAssistantSettings state={initial} />);
    openPhoneStep();
    fireEvent.click(screen.getByRole("button", { name: "Gerar mensagem de confirmação" }));
    expect(screen.getByText(/Informe seu telefone com DDD/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Seu WhatsApp pessoal com DDD"), { target: { value: "11999999999" } });
    fireEvent.click(screen.getByRole("button", { name: "Gerar mensagem de confirmação" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Leia e aceite");
    expect(actions.pair).not.toHaveBeenCalled();
  });

  it("shows a safe transport error and keeps the entered phone for retry", async () => {
    actions.pair.mockRejectedValue(new Error("private server information"));
    render(<WhatsAppAssistantSettings state={initial} />);
    openPhoneStep();
    fireEvent.change(screen.getByLabelText("Seu WhatsApp pessoal com DDD"), { target: { value: "11999999999" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /Quero ativar o assistente/ }));
    fireEvent.click(screen.getByRole("button", { name: "Gerar mensagem de confirmação" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível preparar o vínculo");
    expect(screen.queryByText(/private server/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Seu WhatsApp pessoal com DDD")).toHaveValue("(11) 99999-9999");
    expect(screen.queryByText(pairing.message)).not.toBeInTheDocument();
  });

  it("builds the send link but never concludes before the backend verifies ownership", async () => {
    render(<WhatsAppAssistantSettings state={initial} />);
    await generateCode();
    const form = actions.pair.mock.calls[0][0] as FormData;
    expect(form.get("phone")).toBe("(11) 99999-9999");
    expect(form.get("consent")).toBe("yes");
    expect(screen.getByRole("link", { name: "Abrir WhatsApp e enviar" })).toHaveAttribute("href", `https://wa.me/15673812105?text=${encodeURIComponent(pairing.message)}`);
    expect(screen.getByText(/expira em 10 minutos/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Já enviei, verificar vínculo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Ainda não recebemos a confirmação");
    expect(screen.queryByRole("button", { name: "Concluir" })).not.toBeInTheDocument();
    expect(screen.queryByText("WhatsApp vinculado")).not.toBeInTheDocument();
  });

  it("concludes only with a verified active response from the backend", async () => {
    actions.check.mockResolvedValue({ ok: true, enabled: true, verified: true, phone: "whatsapp:+5511999999999" });
    render(<WhatsAppAssistantSettings state={initial} />);
    await generateCode();
    fireEvent.click(screen.getByRole("button", { name: "Já enviei, verificar vínculo" }));
    expect(await screen.findByText("WhatsApp vinculado")).toBeInTheDocument();
    expect(actions.check).toHaveBeenCalledOnce();
    expect(actions.refresh).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Concluir" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("does not treat an enabled but unverified response as complete", async () => {
    actions.check.mockResolvedValue({ ok: true, enabled: true, verified: false, phone: null });
    render(<WhatsAppAssistantSettings state={initial} />);
    await generateCode();
    fireEvent.click(screen.getByRole("button", { name: "Já enviei, verificar vínculo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Aguardando sua mensagem");
    expect(screen.queryByRole("button", { name: "Concluir" })).not.toBeInTheDocument();
  });

  it("keeps activation unavailable while service configuration is incomplete", () => {
    render(<WhatsAppAssistantSettings state={{ ...initial, aiReady: false }} />);
    expect(screen.getByRole("button", { name: "Vincular meu WhatsApp" })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("responsável pelo aplicativo");
  });

  it("explains expiry and checks the server before offering another code", async () => {
    actions.pair.mockResolvedValue({ ok: true, pairing: { ...pairing, expiresAt: new Date(Date.now() - 1000).toISOString() }, message: "Envie o código" });
    render(<WhatsAppAssistantSettings state={initial} />);
    await generateCode();
    expect(screen.getByText(/Este código expirou/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Abrir WhatsApp e enviar" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Já enviei, verificar vínculo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("O código expirou e o vínculo ainda não foi confirmado");
    await waitFor(() => expect(screen.getByRole("button", { name: "Alterar número ou código" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Alterar número ou código" }));
    expect(screen.getByRole("button", { name: "Gerar mensagem de confirmação" })).toBeInTheDocument();
    expect(actions.pair).toHaveBeenCalledOnce();
  });

  it("preserves recent jobs and the real unbind action for a linked account", async () => {
    render(<WhatsAppAssistantSettings state={{ ...initial, enabled: true, verified: true, phone: "whatsapp:+5511999999999", jobs: [{ id: "job", status: "done", direction: "inbound", createdAt: "2026-12-02T15:00:00Z", resultId: "saved" }] }} />);
    expect(screen.getByText("Número verificado")).toBeInTheDocument();
    expect(screen.getByText(/registro salvo/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Desativar e desvincular" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Assistente desativado");
    expect(actions.disable).toHaveBeenCalledOnce();
  });
});
