import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminLogin } from "./index";

const deps = vi.hoisted(() => ({ login: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
vi.mock("@/actions/admin", () => ({ adminLoginAction: deps.login }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: deps.replace, refresh: deps.refresh }) }));

describe("admin login", () => {
  beforeEach(() => { vi.clearAllMocks(); deps.login.mockResolvedValue({ ok: true }); });

  it("focuses missing fields and never sends empty credentials", () => {
    render(<AdminLogin />);
    fireEvent.click(screen.getByRole("button", { name: "Entrar na administração" }));
    expect(screen.getByLabelText("Usuário administrativo")).toHaveFocus();
    expect(screen.getByText("Informe o usuário administrativo.")).toBeInTheDocument();
    expect(deps.login).not.toHaveBeenCalled();
  });

  it("submits entered credentials and navigates only on success", async () => {
    render(<AdminLogin />);
    fireEvent.change(screen.getByLabelText("Usuário administrativo"), { target: { value: " operador " } });
    fireEvent.change(screen.getByLabelText("Senha administrativa"), { target: { value: "entered-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Entrar na administração" }));
    await waitFor(() => expect(deps.login).toHaveBeenCalledExactlyOnceWith({ username: "operador", password: "entered-password" }));
    expect(deps.replace).toHaveBeenCalledWith("/admin");
    expect(deps.refresh).toHaveBeenCalledOnce();
  });

  it("shows a safe login failure and preserves account-login alternatives", async () => {
    deps.login.mockResolvedValue({ ok: false, message: "Credenciais inválidas." });
    render(<AdminLogin />);
    fireEvent.change(screen.getByLabelText("Usuário administrativo"), { target: { value: "operador" } });
    fireEvent.change(screen.getByLabelText("Senha administrativa"), { target: { value: "entered-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Entrar na administração" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Credenciais inválidas.");
    expect(deps.replace).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Entrar com conta do aplicativo" })).toHaveAttribute("href", "/login?next=/admin");
    expect(screen.getByRole("link", { name: "Continuar com Google" })).toHaveAttribute("href", "/api/auth/google/start?next=/admin");
  });

  it("allows revealing the password and prevents duplicate submits while pending", async () => {
    let resolve!: (result: { ok: true }) => void;
    deps.login.mockReturnValue(new Promise((done) => { resolve = done; }));
    render(<AdminLogin />);
    fireEvent.change(screen.getByLabelText("Usuário administrativo"), { target: { value: "operador" } });
    fireEvent.change(screen.getByLabelText("Senha administrativa"), { target: { value: "entered-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Mostrar senha" }));
    expect(screen.getByLabelText("Senha administrativa")).toHaveAttribute("type", "text");
    fireEvent.click(screen.getByRole("button", { name: "Entrar na administração" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Entrando…" })).toBeDisabled());
    resolve({ ok: true });
    await waitFor(() => expect(deps.replace).toHaveBeenCalledWith("/admin"));
    expect(deps.login).toHaveBeenCalledOnce();
  });
});
