import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ClinicalWorkspace, ClinicalFollowupCard } from "./index";
import type { ClinicalSummaryView, ClinicalWorkspaceView } from "@/types/clinical-ai";

const deps = vi.hoisted(() => ({ workspace: vi.fn(), transcript: vi.fn(), source: vi.fn(), save: vi.fn(), consent: vi.fn(), request: vi.fn(), review: vi.fn(), discard: vi.fn(), remove: vi.fn(), audioRequest: vi.fn(), audioRead: vi.fn(), audioCancel: vi.fn() }));
vi.mock("@/actions/clinical-ai", () => ({ getClinicalWorkspaceAction: deps.workspace, getClinicalTranscriptAction: deps.transcript, getClinicalSourceAction: deps.source, saveClinicalTranscriptAction: deps.save, saveClinicalConsentAction: deps.consent, requestClinicalSummaryAction: deps.request, reviewClinicalSummaryAction: deps.review, discardClinicalSummaryAction: deps.discard, deleteClinicalTranscriptsAction: deps.remove }));
vi.mock("@/actions/clinical-audio", () => ({ requestClinicalAudioAction: deps.audioRequest, getClinicalAudioResultAction: deps.audioRead, cancelClinicalAudioAction: deps.audioCancel }));

const content = { overview: "Síntese fundamentada.", patientReports: "Relato registrado.", professionalObservations: "", recordedPractices: "", agreedNextSteps: "", pointsToClarify: "Rever uma informação." };
function summary(patch: Partial<ClinicalSummaryView> = {}): ClinicalSummaryView {
  return { id: "summary", kind: "session", appointmentId: "appointment", status: "draft", stale: false, createdAt: "2026-12-02T15:00:00Z", reviewedAt: null, periodDays: null, sources: [], content: { ...content }, errorCode: null, ...patch };
}
function view(): ClinicalWorkspaceView {
  return { consent: { transcriptAllowed: true, aiAllowed: true, updatedAt: "2026-12-02T15:00:00Z" }, appointments: [{ id: "appointment", startsAt: "2026-12-02T15:00:00Z", type: "Sessão", status: "realizada", videoUrl: null }], transcripts: [], summaries: [], audioJobs: [], aiReady: true, canGenerateLongitudinal: false, evolutionAppointmentIds: [], hasOlderAppointments: false, hasOlderSummaries: false };
}
let readView: ClinicalWorkspaceView;
async function renderWorkspace(value = view()) {
  readView = value;
  const rendered = render(<ClinicalWorkspace patientId="patient" initialView={value} />);
  await act(async () => { await Promise.resolve(); });
  return rendered;
}

describe("clinical workspace", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/");
    const current = view();
    deps.workspace.mockResolvedValue({ ok: true, data: current });
    readView = current;
    deps.transcript.mockImplementation(async (_patientId: string, appointmentId: string) => {
      const transcript = readView.transcripts.find((item) => item.appointmentId === appointmentId);
      return { ok: true, data: { text: transcript && !transcript.deleted ? "Texto salvo." : "", version: transcript?.version ?? 0, source: transcript?.source ?? "manual" } };
    });
    for (const action of [deps.save, deps.consent, deps.request, deps.review, deps.discard, deps.remove, deps.audioRequest, deps.audioCancel]) action.mockResolvedValue({ ok: true, message: "Operação concluída." });
    deps.audioRead.mockResolvedValue({ ok: true, data: { text: "Falas transcritas do áudio.", appointmentId: "appointment" } });
  });
  afterEach(() => vi.useRealTimers());

  it("reads only the selected appointment and does not send anything to AI", async () => {
    await renderWorkspace();
    expect(screen.getByRole("textbox", { name: "Texto transcrito da sessão" })).toHaveValue("");
    expect(deps.transcript).toHaveBeenCalledExactlyOnceWith("patient", "appointment", undefined); expect(deps.request).not.toHaveBeenCalled();
    expect(screen.getByText(/Não há captura automática/)).toBeInTheDocument();
  });

  it("requires explicit confirmation to cancel an in-flight summary", async () => {
    const initial = view(); initial.summaries = [summary({ status: "processing", content: null })];
    await renderWorkspace(initial);
    const section = screen.getByRole("region", { name: "Resumo da sessão selecionada" });
    fireEvent.click(within(section).getByRole("button", { name: "Cancelar pedido" }));
    expect(deps.discard).not.toHaveBeenCalled();
    expect(within(section).getByText(/Uma chamada já iniciada pode ter consumo/)).toBeInTheDocument();
    fireEvent.click(within(section).getByRole("checkbox", { name: /Confirmo descartar/ }));
    fireEvent.click(within(section).getByRole("button", { name: "Cancelar pedido" }));
    await waitFor(() => expect(deps.discard).toHaveBeenCalledExactlyOnceWith("patient", "summary"));
    expect(deps.review).not.toHaveBeenCalled();
  });

  it("saves text only on explicit action with the version read from the server", async () => {
    const initial = view(); initial.transcripts = [{ id: "source", appointmentId: "appointment", version: 3, source: "manual", createdAt: "2026-12-02", deleted: false }];
    deps.transcript.mockResolvedValue({ ok: true, data: { text: "Original.", version: 3, source: "manual" } });
    const next = { ...initial, transcripts: [{ ...initial.transcripts[0], version: 4 }] };
    deps.workspace.mockResolvedValue({ ok: true, data: next });
    await renderWorkspace(initial);
    const editor = await screen.findByDisplayValue("Original.");
    fireEvent.change(editor, { target: { value: "Texto revisado." } });
    expect(deps.save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Salvar transcrição" }));
    await waitFor(() => expect(deps.save).toHaveBeenCalledWith("patient", { appointmentId: "appointment", expectedVersion: 3, source: "manual", text: "Texto revisado." }));
    await screen.findByText(/versão salva 4/);
    expect(deps.request).not.toHaveBeenCalled();
  });

  it("retains the text and error after a failed save", async () => {
    deps.save.mockResolvedValue({ ok: false, message: "Outra versão foi salva. Revise antes de tentar novamente." });
    await renderWorkspace();
    const editor = screen.getByRole("textbox", { name: "Texto transcrito da sessão" });
    fireEvent.change(editor, { target: { value: "Texto que não pode desaparecer." } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar transcrição" }));
    await screen.findByText(/Outra versão foi salva/);
    expect(editor).toHaveValue("Texto que não pode desaparecer.");
    expect(screen.getByText(/Alterações não salvas/)).toBeInTheDocument();
  });

  it("requires a separate transmission confirmation before generating a summary", async () => {
    const initial = view(); initial.evolutionAppointmentIds = ["appointment"];
    await renderWorkspace(initial);
    const section = screen.getByRole("region", { name: "Resumo da sessão selecionada" });
    fireEvent.click(within(section).getByRole("button", { name: "Gerar rascunho com IA" }));
    expect(deps.request).not.toHaveBeenCalled();
    fireEvent.click(within(section).getByRole("checkbox", { name: /Confirmo enviar/ }));
    fireEvent.click(within(section).getByRole("button", { name: "Gerar rascunho com IA" }));
    await waitFor(() => expect(deps.request).toHaveBeenCalledWith("patient", { kind: "session", appointmentId: "appointment", periodDays: null, confirmed: true }));
  });

  it("keeps transcript edits during read-only polling and blocks saving over a newer version", async () => {
    vi.useFakeTimers();
    const initial = view(); initial.summaries = [summary({ status: "queued", content: null })];
    const updated = { ...initial, summaries: [summary()], transcripts: [{ id: "new", appointmentId: "appointment", version: 5, source: "manual", createdAt: "2026-12-02", deleted: false }] };
    deps.workspace.mockResolvedValue({ ok: true, data: updated });
    await renderWorkspace(initial);
    fireEvent.change(screen.getByRole("textbox", { name: "Texto transcrito da sessão" }), { target: { value: "Edição local mantida." } });
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(screen.getByRole("textbox", { name: "Texto transcrito da sessão" })).toHaveValue("Edição local mantida.");
    expect(screen.getByText(/Há uma versão mais recente salva/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Salvar transcrição" })).toBeDisabled();
    expect(deps.request).not.toHaveBeenCalled(); expect(deps.transcript).toHaveBeenCalledOnce();
  });

  it("reviews an edited draft only after explicit professional confirmation", async () => {
    const initial = view(); initial.summaries = [summary()]; await renderWorkspace(initial);
    fireEvent.change(screen.getByRole("textbox", { name: "Síntese do acompanhamento" }), { target: { value: "Correção feita pelo profissional." } });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar revisão e salvar síntese" }));
    expect(deps.review).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox", { name: /Revisei todas as seções/ }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar revisão e salvar síntese" }));
    await waitFor(() => expect(deps.review).toHaveBeenCalledWith("patient", { summaryId: "summary", content: { ...content, overview: "Correção feita pelo profissional." }, confirmed: true }));
  });

  it("does not approve a stale draft or one whose AI permission was revoked", async () => {
    const initial = view(); initial.summaries = [summary({ stale: true })]; initial.consent.aiAllowed = false;
    await renderWorkspace(initial);
    expect(screen.getByRole("button", { name: "Confirmar revisão e salvar síntese" })).toBeDisabled();
    expect(screen.getByText(/As fontes mudaram/)).toBeInTheDocument();
  });

  it("keeps the last reviewed longitudinal version visible while a new draft exists", () => {
    const initial = view(); initial.summaries = [summary({ id: "new-draft", kind: "longitudinal", content: { ...content, overview: "Ainda não revisado." } }), summary({ id: "reviewed", kind: "longitudinal", status: "reviewed", reviewedAt: "2026-12-02T14:00:00Z", content: { ...content, overview: "Versão revisada preservada." } })];
    render(<ClinicalFollowupCard patientId="patient" view={initial} onOpen={vi.fn()} />);
    expect(screen.getByText("Versão revisada preservada.")).toBeInTheDocument();
    expect(screen.queryByText("Ainda não revisado.")).not.toBeInTheDocument();
    expect(screen.getByText(/Há uma nova geração/)).toBeInTheDocument();
  });

  it("requires reviewed session sources or professional evolutions for a longitudinal synthesis", async () => {
    const initial = view(); initial.transcripts = [{ id: "source", appointmentId: "appointment", version: 1, source: "manual", createdAt: "2026-12-02", deleted: false }];
    await renderWorkspace(initial); await screen.findByDisplayValue("Texto salvo.");
    const session = screen.getByRole("region", { name: "Resumo da sessão selecionada" });
    const longitudinal = screen.getByRole("region", { name: "Síntese do acompanhamento" });
    expect(within(session).getByRole("button", { name: "Gerar rascunho com IA" })).not.toBeDisabled();
    expect(within(longitudinal).getByRole("button", { name: "Gerar rascunho com IA" })).toBeDisabled();
    expect(within(longitudinal).getByText(/Revise um resumo de sessão/)).toBeInTheDocument();
  });

  it("uses complete backend eligibility rather than inferring absence from a limited history page", async () => {
    const initial = view(); initial.canGenerateLongitudinal = true; initial.hasOlderSummaries = true;
    await renderWorkspace(initial);
    const longitudinal = screen.getByRole("region", { name: "Síntese do acompanhamento" });
    expect(within(longitudinal).getByRole("button", { name: "Gerar rascunho com IA" })).not.toBeDisabled();
  });

  it("preserves unsaved text on session switch and reads the actual version even without visible metadata", async () => {
    window.history.replaceState({}, "", "/pacientes/patient?tab=sessoes");
    const initial = view(); initial.appointments.push({ id: "second", startsAt: "2026-11-30T15:00:00Z", type: "Outra sessão", status: "realizada", videoUrl: null });
    deps.workspace.mockResolvedValue({ ok: true, data: initial });
    deps.transcript.mockImplementation(async (_patient: string, appointmentId: string) => ({ ok: true, data: { text: appointmentId === "second" ? "Texto da segunda sessão." : "", version: appointmentId === "second" ? 7 : 0, source: "manual" } }));
    await renderWorkspace(initial);
    fireEvent.change(screen.getByRole("textbox", { name: "Texto transcrito da sessão" }), { target: { value: "Texto local ainda não salvo." } });
    fireEvent.change(screen.getByLabelText("Sessão deste paciente"), { target: { value: "second" } });
    expect(screen.getByRole("dialog", { name: "Descartar conteúdo não salvo?" })).toBeInTheDocument();
    expect(deps.transcript).not.toHaveBeenCalledWith("patient", "second", undefined);
    fireEvent.click(screen.getByRole("button", { name: "Continuar editando" }));
    expect(screen.getByRole("textbox", { name: "Texto transcrito da sessão" })).toHaveValue("Texto local ainda não salvo.");
    fireEvent.change(screen.getByLabelText("Sessão deste paciente"), { target: { value: "second" } });
    fireEvent.click(screen.getByRole("button", { name: "Descartar e sair" }));
    await screen.findByDisplayValue("Texto da segunda sessão.");
    expect(screen.getByText(/versão salva 7/)).toBeInTheDocument();
    expect(window.location.search).toContain("appointmentId=second");
    expect(deps.workspace).toHaveBeenCalledWith("patient", "second");
  });

  it("imports a subtitle file into the editor without saving or invoking AI", async () => {
    await renderWorkspace();
    const file = new File([""], "sessao.vtt", { type: "text/vtt" });
    Object.defineProperty(file, "text", { value: async () => "WEBVTT\n\n00:01.000 --> 00:02.000\nFala completa." });
    fireEvent.change(screen.getByLabelText("Importar arquivo de texto"), { target: { files: [file] } });
    await screen.findByDisplayValue("Fala completa.");
    expect(screen.getByLabelText("Origem do texto")).toHaveValue("file");
    expect(deps.save).not.toHaveBeenCalled(); expect(deps.request).not.toHaveBeenCalled();
  });

  it("allows manual text with AI unavailable and requires acknowledgement to change consent", async () => {
    const initial = view(); initial.aiReady = false; await renderWorkspace(initial);
    expect(screen.getByRole("button", { name: "Salvar transcrição" })).not.toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Salvar permissões" }));
    expect(deps.consent).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox", { name: /Confirmo que informei a pessoa/ }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar permissões" }));
    await waitFor(() => expect(deps.consent).toHaveBeenCalledWith("patient", { transcriptAllowed: true, aiAllowed: true, acknowledged: true }));
  });

  it("requires confirmation to delete stored transcript versions", async () => {
    const initial = view(); initial.transcripts = [{ id: "source", appointmentId: "appointment", version: 1, source: "manual", createdAt: "2026-12-02", deleted: false }]; await renderWorkspace(initial);
    await screen.findByDisplayValue("Texto salvo.");
    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão das transcrições" }));
    expect(deps.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox", { name: /Confirmo excluir os textos/ }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão das transcrições" }));
    await waitFor(() => expect(deps.remove).toHaveBeenCalledWith("patient", "appointment", { confirmed: true }));
  });

  it("loads an audio draft without saving it and passes its ID only on explicit transcript save", async () => {
    const initial = view(); initial.audioJobs = [{ id: "audio-draft", appointmentId: "appointment", status: "draft", createdAt: "2026-12-02", audioSeconds: 30, errorCode: null }];
    const updated = { ...initial, audioJobs: [{ ...initial.audioJobs[0], status: "consumed" }], transcripts: [{ id: "new-source", appointmentId: "appointment", version: 1, source: "audio", createdAt: "2026-12-02", deleted: false }] };
    deps.workspace.mockResolvedValue({ ok: true, data: updated });
    await renderWorkspace(initial);
    fireEvent.click(screen.getByText("Transcrever um áudio já gravado"));
    fireEvent.click(screen.getByRole("button", { name: "Carregar resultado no editor" }));
    await screen.findByDisplayValue("Falas transcritas do áudio.");
    expect(deps.save).not.toHaveBeenCalled(); expect(deps.request).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Salvar transcrição" }));
    await waitFor(() => expect(deps.save).toHaveBeenCalledWith("patient", { appointmentId: "appointment", expectedVersion: 0, source: "audio", text: "Falas transcritas do áudio.", audioJobId: "audio-draft" }));
    await screen.findByText(/Texto já adicionado como fonte/);
    expect(screen.queryByText(/O texto ainda precisa ser salvo como transcrição/)).not.toBeInTheDocument();
  });

  it("refuses an audio result from another appointment and requires confirmation before canceling", async () => {
    const initial = view(); initial.audioJobs = [{ id: "audio-draft", appointmentId: "appointment", status: "draft", createdAt: "2026-12-02", audioSeconds: 30, errorCode: null }];
    deps.audioRead.mockResolvedValue({ ok: true, data: { text: "Outro atendimento.", appointmentId: "other" } });
    await renderWorkspace(initial); fireEvent.click(screen.getByText("Transcrever um áudio já gravado"));
    fireEvent.click(screen.getByRole("button", { name: "Carregar resultado no editor" }));
    await screen.findByText(/Não foi possível carregar o resultado desta sessão/);
    expect(screen.getByRole("textbox", { name: "Texto transcrito da sessão" })).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: "Cancelar processamento de áudio" }));
    expect(deps.audioCancel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox", { name: /Confirmo cancelar este processamento/ }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar processamento de áudio" }));
    await waitFor(() => expect(deps.audioCancel).toHaveBeenCalledWith("patient", "audio-draft"));
  });

  it("reads a source only on request and passes the exact version/hash reference", async () => {
    const reference = { key: "evolution-v2", type: "evolution" as const, id: "evolution", appointmentId: "appointment", date: "2026-12-02T15:00:00Z", version: 2, hash: "hash-of-v2" };
    const initial = view(); initial.summaries = [summary({ status: "reviewed", reviewedAt: "2026-12-02", sources: [reference] })];
    deps.source.mockResolvedValue({ ok: true, data: { title: "Evolução versão 2", text: "Fonte profissional original." } });
    await renderWorkspace(initial);
    expect(deps.source).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Fontes utilizadas (1)"));
    fireEvent.click(screen.getByRole("button", { name: /Registro profissional ·/ }));
    await screen.findByText("Fonte profissional original.");
    expect(deps.source).toHaveBeenCalledWith("patient", reference);
  });

  it("keeps oversized reviewer text instead of silently cutting it", async () => {
    const initial = view(); initial.summaries = [summary()]; await renderWorkspace(initial);
    const editor = screen.getByRole("textbox", { name: "Síntese do acompanhamento" });
    const longText = "a".repeat(6001);
    fireEvent.change(editor, { target: { value: longText } });
    fireEvent.click(screen.getByRole("checkbox", { name: /Revisei todas as seções/ }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar revisão e salvar síntese" }));
    expect(deps.review).not.toHaveBeenCalled(); expect(editor).toHaveValue(longText);
    expect(screen.getByText("Cada seção aceita até 6.000 caracteres.")).toBeInTheDocument();
  });
});
