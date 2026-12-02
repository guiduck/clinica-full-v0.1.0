import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FinanceDateFilter } from "./index";

function typeDigits(input: HTMLInputElement, digits: string) {
  for (const digit of digits) fireEvent.change(input, { target: { value: input.value + digit } });
}

describe("financial date filter draft", () => {
  it("preserves every partial keystroke and commits only a complete valid date", () => {
    const commit = vi.fn();
    render(<FinanceDateFilter label="De" value="" onValueChange={commit} />);
    const input = screen.getByRole("textbox", { name: "De" }) as HTMLInputElement;
    typeDigits(input, "0201202");
    expect(input).toHaveValue("02/01/202");
    expect(commit).not.toHaveBeenCalled();
    typeDigits(input, "7");
    expect(input).toHaveValue("02/01/2027");
    expect(commit).toHaveBeenCalledExactlyOnceWith("2027-01-02");
  });

  it("rejects impossible calendar dates and preserves the invalid draft for correction", () => {
    const commit = vi.fn();
    render(<FinanceDateFilter label="Até" value="" onValueChange={commit} />);
    const input = screen.getByRole("textbox", { name: "Até" }) as HTMLInputElement;
    typeDigits(input, "31022027");
    expect(input).toHaveValue("31/02/2027");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Informe uma data válida");
    expect(commit).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "28/02/2027" } });
    expect(commit).toHaveBeenCalledExactlyOnceWith("2027-02-28");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("reports incomplete input on blur, clears the URL filter explicitly and follows navigation", () => {
    const commit = vi.fn();
    const { rerender } = render(<FinanceDateFilter label="De" value="01/12/2026" onValueChange={commit} />);
    const input = screen.getByRole("textbox", { name: "De" });
    fireEvent.change(input, { target: { value: "12" } });
    fireEvent.blur(input);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(commit).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "" } });
    expect(commit).toHaveBeenCalledExactlyOnceWith(null);
    rerender(<FinanceDateFilter label="De" value="15/01/2027" onValueChange={commit} />);
    expect(input).toHaveValue("15/01/2027");
    expect(input).toHaveAttribute("aria-invalid", "false");
  });
});
