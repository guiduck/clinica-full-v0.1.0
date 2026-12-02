import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RouteError } from "./index";

describe("route error recovery", () => {
  it("keeps internal errors private and allows retrying", () => {
    const reset = vi.fn();
    render(<RouteError error={Object.assign(new Error("private patient data"), { digest: "123456" })} reset={reset} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível carregar esta página");
    expect(screen.queryByText(/private patient data/)).not.toBeInTheDocument();
    expect(screen.getByText(/123456/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(reset).toHaveBeenCalledOnce();
    expect(screen.getByRole("link", { name: "Voltar ao painel" })).toHaveAttribute("href", "/dashboard");
  });
});
