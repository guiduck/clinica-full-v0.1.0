import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { MessageComposerDialog } from "./message-composer-dialog";

const schedule = vi.hoisted(() => vi.fn());
const appointments = vi.hoisted(() => vi.fn());
vi.mock("@/actions/messages", () => ({ scheduleMessageAction: schedule, getMessageAppointmentsAction: appointments }));
const patient = { id: "p1", name: "Ana", email: "ana@example.test", phone: "+55 (61) 99999-9999", emailConsent: true, whatsappConsent: true };

function select(label: string, option: string) {
  fireEvent.keyDown(screen.getByRole("combobox", { name: label }), { key: "Enter" });
  fireEvent.click(screen.getByRole("option", { name: option }));
}

describe("message composer", () => {
  beforeAll(() => { Element.prototype.scrollIntoView = vi.fn(); });
  beforeEach(() => {
    schedule.mockReset().mockResolvedValue({ ok: true, message: "Programada" });
    appointments.mockReset().mockResolvedValue({ ok: true, appointments: [{ id: "a1", date: "20/11/2026", time: "14:00", type: "Sessão individual", label: "20/11/2026 · 14:00 · Sessão individual" }] });
  });
  afterEach(() => { vi.restoreAllMocks(); });

  function mount(extra = {}) {
    return render(<MessageComposerDialog open onOpenChange={vi.fn()} patients={[patient]} professionalName="Dra. Marina" defaultPatientId="p1" initialChannel="whatsapp" {...extra} />);
  }

  it("schedules only variables, respecting name overrides and locked copy", async () => {
    mount();
    fireEvent.change(screen.getByLabelText("Mensagem livre"), { target: { value: "Até breve" } });
    fireEvent.click(screen.getByText("Conferir ou sobrescrever variáveis"));
    fireEvent.change(screen.getByLabelText("Nome do paciente"), { target: { value: "Aninha" } });
    fireEvent.change(screen.getByLabelText("Nome do profissional"), { target: { value: "Marina" } });
    fireEvent.click(screen.getByRole("button", { name: "Programar envio" }));
    await waitFor(() => expect(schedule).toHaveBeenCalledOnce());
    const input = schedule.mock.calls[0][0];
    expect(input).toMatchObject({ templateKey: "personal_message", templateValues: { patientName: "Aninha", professionalName: "Marina", freeText: "Até breve" } });
    expect(input.body).toBeUndefined();
    expect(screen.queryByLabelText("Texto completo do modelo")).not.toBeInTheDocument();
  });

  it("prefills appointment variables and permits a one-message date override", async () => {
    mount();
    select("Modelo de mensagem", "Lembrete de consulta");
    await waitFor(() => expect(screen.getByLabelText("Data da consulta")).toHaveValue("2026-11-20"));
    expect(screen.getByLabelText("Horário")).toHaveValue("14:00");
    fireEvent.change(screen.getByLabelText("Data da consulta"), { target: { value: "2026-11-25" } });
    fireEvent.change(screen.getByLabelText("Mensagem livre"), { target: { value: "Traga água" } });
    fireEvent.click(screen.getByRole("button", { name: "Programar envio" }));
    await waitFor(() => expect(schedule).toHaveBeenCalledOnce());
    expect(schedule.mock.calls[0][0].templateValues).toMatchObject({ appointmentDate: "25/11/2026", appointmentTime: "14:00" });
  });

  it("opens a complete template by link without scheduling or claiming delivery", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    mount({ templateSchedulingAvailable: false });
    fireEvent.change(screen.getByLabelText("Mensagem livre"), { target: { value: "Até breve" } });
    expect(screen.getByRole("button", { name: "Programar envio" })).toBeDisabled();
    select("Forma de envio", "Abrir no WhatsApp Web");
    expect(screen.queryByLabelText("Enviar em")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Abrir WhatsApp Web" }));
    const url = new URL(open.mock.calls[0][0] as string);
    expect(url.pathname).toBe("/5561999999999");
    expect(url.searchParams.get("text")).toContain("O consultório de Dra. Marina enviou esta mensagem para você: Até breve.");
    expect(schedule).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("não confirma a entrega");
  });

  it("allows full customization only through the manual link flow", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    mount();
    fireEvent.change(screen.getByLabelText("Mensagem livre"), { target: { value: "Até breve" } });
    fireEvent.click(screen.getByRole("button", { name: "Personalizar texto completo para WhatsApp Web" }));
    expect((screen.getByLabelText("Mensagem livre") as HTMLTextAreaElement).value).toContain("Até breve");
    fireEvent.change(screen.getByLabelText("Mensagem livre"), { target: { value: "Texto totalmente personalizado!" } });
    fireEvent.click(screen.getByRole("button", { name: "Abrir WhatsApp Web" }));
    expect(new URL(open.mock.calls[0][0] as string).searchParams.get("text")).toBe("Texto totalmente personalizado!");
    expect(schedule).not.toHaveBeenCalled();
  });

  it("keeps consent enforcement for manual WhatsApp links", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    mount({ patients: [{ ...patient, whatsappConsent: false }] });
    fireEvent.keyDown(screen.getByRole("tab", { name: "Mensagem livre" }), { key: "Enter" });
    fireEvent.change(screen.getByLabelText("Mensagem livre"), { target: { value: "Olá" } });
    expect(screen.getByRole("button", { name: "Abrir WhatsApp Web" })).toBeDisabled();
    expect(open).not.toHaveBeenCalled();
  });
});
