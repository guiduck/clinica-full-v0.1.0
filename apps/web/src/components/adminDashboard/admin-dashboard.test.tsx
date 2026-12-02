import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminDashboard } from "./index";
import { adminDateTime, adminUsd } from "./formatters";
import type { AdminDashboardView } from "@/types/admin";

const deps = vi.hoisted(() => ({ refresh: vi.fn(), replace: vi.fn(), action: vi.fn(), logout: vi.fn(), query: "days=30&cursor=old" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: deps.refresh, replace: deps.replace }), useSearchParams: () => new URLSearchParams(deps.query) }));
vi.mock("@/actions/admin", () => ({ refreshAdminHealthAction: deps.action }));
vi.mock("@/actions/auth", () => ({ logoutFromClient: deps.logout }));

function dashboard(): AdminDashboardView {
  return {
    notices: [{ key: "legal", title: "Identificação jurídica pendente", message: "Preencha os dados públicos do responsável." }],
    health: {
      services: [{ service: "database", label: "PostgreSQL", status: "healthy", message: "Consulta concluída.", checkedAt: "2026-12-02T15:00:00Z", latencyMs: 12 }],
      history: [{ id: "health-1", service: "database", status: "healthy", code: "OK", checkedAt: "2026-12-02T15:00:00Z", latencyMs: 12 }],
      queue: { available: true, scheduledPending: 2, scheduledFailed: 1, assistantPending: 0, assistantFailed: 0, assistantUncertain: 1 },
    },
    ai: {
      available: true, days: 30, totalRequests: 2, failedRequests: 1, unknownCostRequests: 1, estimatedCostUsd: "0.000123", inputTokens: 100, outputTokens: 20, audioSeconds: 4,
      bySource: [{ source: "whatsapp_assistant", operation: "transcription", model: "gpt-transcribe", requests: 2, estimatedCostUsd: "0.000123", unknownCosts: 1 }],
      events: [{ id: "event-1", userId: "private-owner-id", source: "whatsapp_assistant", operation: "transcription", model: "gpt-transcribe", status: "failed", inputTokens: null, outputTokens: null, cachedInputTokens: null, audioSeconds: 4, estimatedCostUsd: null, startedAt: "2026-12-02T15:00:00Z", durationMs: 125, errorCode: "PROVIDER_FAILURE" }],
      nextCursor: "next-cursor",
    },
  };
}

describe("admin operations dashboard", () => {
  beforeEach(() => { vi.clearAllMocks(); deps.query = "days=30&cursor=old"; deps.action.mockResolvedValue({ ok: true, message: "Consulta concluída." }); deps.logout.mockResolvedValue({ ok: true }); });

  it("shows service/queue data and operational metadata without user identifiers", () => {
    const { container } = render(<AdminDashboard view={dashboard()} />);
    expect(screen.getByRole("heading", { name: "Administração" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "PostgreSQL" })).toBeInTheDocument();
    expect(screen.getByText("Identificação jurídica pendente")).toBeInTheDocument();
    expect(screen.getByText("Respostas com entrega incerta")).toBeInTheDocument();
    expect(within(screen.getByRole("table", { name: "Eventos de IA" })).getByText("Sem estimativa")).toBeInTheDocument();
    expect(screen.getByText(/Custos estimados em dólares, não a fatura/)).toBeInTheDocument();
    expect(container.textContent).not.toContain("private-owner-id");
  });

  it("does not present unavailable queue counts as zero", () => {
    const view = dashboard(); view.health.queue.available = false;
    render(<AdminDashboard view={view} />);
    const queue = screen.getByRole("region", { name: "Filas de processamento" });
    expect(within(queue).getByText("Consulta das filas indisponível")).toBeInTheDocument();
    expect(within(queue).queryByText("Mensagens pendentes")).not.toBeInTheDocument();
    expect(within(queue).queryByText("0")).not.toBeInTheDocument();
  });

  it("does not present unavailable usage as zero cost or empty historical activity", () => {
    const view = dashboard(); view.ai.available = false;
    render(<AdminDashboard view={view} />);
    const usage = screen.getByRole("region", { name: "Uso de inteligência artificial" });
    expect(within(usage).getByText("Consulta do uso de IA indisponível")).toBeInTheDocument();
    expect(within(usage).queryByText("Requisições registradas")).not.toBeInTheDocument();
    expect(within(usage).queryByRole("table")).not.toBeInTheDocument();
  });

  it("uses URL links for period and cursor changes, resetting pagination on period change", () => {
    render(<AdminDashboard view={dashboard()} />);
    expect(screen.getByRole("link", { name: "7 dias" })).toHaveAttribute("href", "/admin?days=7");
    expect(screen.getByRole("link", { name: "30 dias" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Próximos eventos" })).toHaveAttribute("href", "/admin?days=30&cursor=next-cursor");
    expect(screen.getByRole("link", { name: "Voltar ao início" })).toHaveAttribute("href", "/admin?days=30");
  });

  it("refreshes page data only after a successful authenticated health action", async () => {
    render(<AdminDashboard view={dashboard()} />);
    fireEvent.click(screen.getByRole("button", { name: "Atualizar verificações" }));
    await waitFor(() => expect(deps.action).toHaveBeenCalledOnce());
    await waitFor(() => expect(deps.refresh).toHaveBeenCalledOnce());
    expect(screen.getByText("Verificações atualizadas")).toBeInTheDocument();
  });

  it("keeps existing results and shows a recoverable error when refreshing fails", async () => {
    deps.action.mockResolvedValue({ ok: false, message: "Verificação indisponível." });
    render(<AdminDashboard view={dashboard()} />);
    fireEvent.click(screen.getByRole("button", { name: "Atualizar verificações" }));
    expect(await screen.findByText("Verificação indisponível.")).toBeInTheDocument();
    expect(deps.refresh).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "PostgreSQL" })).toBeInTheDocument();
  });

  it("shows honest empty states without implying previous usage was zero", () => {
    const view = dashboard(); view.ai.events = []; view.ai.bySource = []; view.ai.nextCursor = null; view.health.history = [];
    render(<AdminDashboard view={view} />);
    expect(screen.getByText("Nenhum evento de IA encontrado neste período.")).toBeInTheDocument();
    expect(screen.getByText("Nenhuma verificação registrada.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Próximos eventos" })).not.toBeInTheDocument();
  });

  it("formats tiny USD estimates and unknown costs without turning null into zero", () => {
    expect(adminUsd("0.000123")).toContain("0,000123");
    expect(adminUsd("0.0000001")).toBe("< US$ 0,000001");
    expect(adminUsd(null)).toBe("Sem estimativa");
    expect(adminUsd("not-a-number")).toBe("Sem estimativa");
    expect(adminDateTime("2026-12-02T15:00:00Z")).toContain("12:00:00");
  });

  it("does not show zero dollars as a known estimate when every request has unknown cost", () => {
    const view = dashboard();
    view.ai.unknownCostRequests = view.ai.totalRequests;
    view.ai.estimatedCostUsd = "0";
    view.ai.bySource[0].unknownCosts = view.ai.bySource[0].requests;
    view.ai.bySource[0].estimatedCostUsd = "0";
    render(<AdminDashboard view={view} />);
    const label = screen.getByText("Custo estimado conhecido");
    expect(label.parentElement).toHaveTextContent("Sem estimativa");
    expect(within(screen.getByRole("table", { name: "Consumo por origem, operação e modelo" })).getAllByText("Sem estimativa")).toHaveLength(2);
  });

  it("distinguishes WAV-derived estimates and explains that HTTP success does not save a record", () => {
    const view = dashboard();
    view.ai.events[0].costBasis = "wav_estimate";
    view.ai.events[0].status = "succeeded";
    render(<AdminDashboard view={view} />);
    const table = screen.getByRole("table", { name: "Eventos de IA" });
    expect(within(table).getByRole("columnheader", { name: "Base da estimativa" })).toBeInTheDocument();
    expect(within(table).getByText("Duração WAV estimada")).toBeInTheDocument();
    expect(within(table).getByText("Concluída")).toBeInTheDocument();
    expect(screen.getByText(/Não confirma que o cadastro foi salvo/)).toHaveTextContent("CONFIRMAR com o código vigente");
  });

  it("ends the session before navigating to admin login", async () => {
    render(<AdminDashboard view={dashboard()} />);
    fireEvent.click(screen.getByRole("button", { name: "Sair" }));
    await waitFor(() => expect(deps.logout).toHaveBeenCalledOnce());
    await waitFor(() => expect(deps.replace).toHaveBeenCalledWith("/admin/login"));
    expect(deps.refresh).toHaveBeenCalledOnce();
  });

  it("does not claim logout succeeded when the action fails", async () => {
    deps.logout.mockRejectedValue(new Error("private internal details"));
    render(<AdminDashboard view={dashboard()} />);
    fireEvent.click(screen.getByRole("button", { name: "Sair" }));
    expect(await screen.findByText("Não foi possível sair")).toBeInTheDocument();
    expect(deps.replace).not.toHaveBeenCalled();
    expect(screen.queryByText("private internal details")).not.toBeInTheDocument();
  });
});
