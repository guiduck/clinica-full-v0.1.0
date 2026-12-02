import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppShell } from "./index";
import { BottomNavigation } from "./bottom-navigation";

vi.mock("@/components/appointmentComposer", () => ({ AppointmentComposerProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/financeEntryComposer", () => ({ FinanceEntryComposerProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/messageComposer", () => ({ MessageComposerProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/tooltip", () => ({ Tooltip: { Provider: ({ children }: { children: ReactNode }) => children } }));
vi.mock("@/components/onboardingTour", () => ({ OnboardingTour: Object.assign(() => null, { Provider: ({ children }: { children: ReactNode }) => children }) }));
vi.mock("./app-header", () => ({ AppHeader: () => <header>Conta</header> }));
vi.mock("./app-navigation", () => ({ AppNavigation: () => <nav aria-label="Menu">Menu</nav> }));

describe("app shell accessibility", () => {
  it("provides one focusable main landmark reachable from the skip link", () => {
    render(<AppShell userName="Ana" shell={{ notifications: [], pendingMessageCount: 0 }} appointmentPatients={[]} whatsappConfigured={false} initialStep={0} initiallyOpen={false}><h1>Pacientes</h1></AppShell>);
    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("id", "main-content");
    expect(main).toHaveAttribute("tabindex", "-1");
    expect(screen.getByRole("link", { name: "Pular para o conteúdo" })).toHaveAttribute("href", "#main-content");
  });

  it("exposes all five mobile destinations and identifies the current section", () => {
    render(<BottomNavigation path="/financeiro/previsibilidade" />);
    expect(screen.getAllByRole("link")).toHaveLength(5);
    expect(screen.getByRole("link", { name: "Financeiro" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Pacientes" })).not.toHaveAttribute("aria-current");
  });
});
