import { beforeEach, describe, expect, it, vi } from "vitest";
import { processAssistantJob } from "@/services/assistant/assistant-processor";
import { decryptSensitiveValue, encryptSensitiveValue } from "@/lib/security/encryption";
import type { AssistantState } from "@/types/whatsapp-assistant";

const dependencies = vi.hoisted(() => ({ extract: vi.fn(), transcribe: vi.fn(), patient: vi.fn(), finance: vi.fn() }));
const database = vi.hoisted(() => ({
  assistantJob: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), findFirst: vi.fn(), update: vi.fn(), updateMany: vi.fn(), upsert: vi.fn() },
  whatsAppAssistant: { update: vi.fn() }, $transaction: vi.fn(), $queryRaw: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: database }));
vi.mock("@/services/assistant/assistant-ai", () => ({ extractAssistantFields: dependencies.extract, transcribeAssistantAudio: dependencies.transcribe }));
vi.mock("@/services/assistant/assistant-audio", () => ({ downloadAssistantAudio: vi.fn().mockResolvedValue(new Uint8Array([1])), convertAssistantAudio: vi.fn().mockResolvedValue(new Uint8Array([1])) }));
vi.mock("@/services/patients/patients", () => ({ createPatient: dependencies.patient }));
vi.mock("@/services/finance/finance-entries", () => ({ createManualFinanceEntry: dependencies.finance }));

describe("WhatsApp assistant confirmation and idempotency", () => {
  const assistant = { id: "assistant", userId: "owner", phone: "whatsapp:+5511999999999", enabled: true, verifiedAt: new Date(), encryptedState: null as string | null, stateExpiresAt: null as Date | null };
  let job: { id: string; assistantId: string; status: string; direction: string; attempts: number; availableAt: Date; createdAt: Date; encryptedPayload: string; assistant: typeof assistant };
  const state = () => decryptSensitiveValue<AssistantState>(assistant.encryptedState!);
  const send = async (body: string, audio = false, from = assistant.phone) => {
    job = { id: Math.random().toString(36).slice(2), assistantId: assistant.id, status: "pending", direction: "inbound", attempts: 0, availableAt: new Date(Date.now() - 100), createdAt: new Date(), encryptedPayload: encryptSensitiveValue({ body, from, to: "whatsapp:+15673812105", receivedAt: new Date().toISOString(), mediaUrl: audio ? "audio-url" : undefined }), assistant };
    await processAssistantJob(job.id);
  };
  beforeEach(() => {
    vi.clearAllMocks(); vi.stubEnv("SENSITIVE_DATA_ENCRYPTION_KEY", "a".repeat(64));
    assistant.enabled = true; assistant.encryptedState = null; assistant.stateExpiresAt = null;
    database.$transaction.mockImplementation((run) => run(database)); database.$queryRaw.mockResolvedValue([{ locked: true }]);
    database.assistantJob.findUnique.mockImplementation(async () => job); database.assistantJob.findUniqueOrThrow.mockImplementation(async () => job);
    database.assistantJob.findFirst.mockResolvedValue(null);
    database.assistantJob.update.mockImplementation(async ({ data }) => { if (data.status) job.status = data.status; return job; });
    database.whatsAppAssistant.update.mockImplementation(async ({ data }) => Object.assign(assistant, data));
    dependencies.finance.mockResolvedValue({ entry: { id: "saved-entry" } }); dependencies.patient.mockResolvedValue({ id: "saved-patient" });
  });
  it("never saves until exact typed confirmation of the current summary and never repeats the mutation", async () => {
    await send("2");
    dependencies.extract.mockResolvedValue({ description: "Sessão", value: "180,50", date: "11/11/2026", status: "efetivado" });
    await send("Recebi 180,50 de uma sessão hoje");
    const confirmation = state().confirmationCode;
    expect(confirmation).toBeTruthy(); expect(dependencies.finance).not.toHaveBeenCalled();
    await send("sim"); expect(dependencies.finance).not.toHaveBeenCalled();
    await send("CONFIRMAR ERRADO"); expect(dependencies.finance).not.toHaveBeenCalled();
    await send(`CONFIRMAR ${confirmation}`);
    expect(dependencies.finance).toHaveBeenCalledOnce();
    expect(dependencies.finance).toHaveBeenCalledWith("owner", expect.objectContaining({ valueCents: 18050, type: "receita", status: "efetivado" }), database);
    await processAssistantJob(job.id); expect(dependencies.finance).toHaveBeenCalledOnce();
    expect(assistant.encryptedState).toBeNull();
  });
  it("correcting any field invalidates the previous confirmation code", async () => {
    await send("3"); dependencies.extract.mockResolvedValue({ description: "Aluguel", value: "900,00", date: "11/11/2026" }); await send("Aluguel 900 hoje");
    const oldCode = state().confirmationCode;
    dependencies.extract.mockResolvedValue({ description: "Aluguel", value: "950,00", date: "11/11/2026" }); await send("Corrija para 950");
    expect(state().confirmationCode).not.toBe(oldCode);
    await send(`CONFIRMAR ${oldCode}`); expect(dependencies.finance).not.toHaveBeenCalled();
    await send("CANCELAR"); expect(assistant.encryptedState).toBeNull();
  });
  it("transcribes audio into a reviewable draft but never accepts an audio as confirmation", async () => {
    await send("1"); dependencies.transcribe.mockResolvedValue("Cadastre Ana Silva com telefone 11988887777");
    dependencies.extract.mockResolvedValue({ name: "Ana Silva", phone: "11988887777" });
    await send("", true); expect(dependencies.transcribe).toHaveBeenCalledOnce(); expect(dependencies.patient).not.toHaveBeenCalled();
    const code = state().confirmationCode;
    dependencies.transcribe.mockResolvedValue(`CONFIRMAR ${code}`); await send("", true);
    expect(dependencies.patient).not.toHaveBeenCalled();
    await send(`CONFIRMAR ${state().confirmationCode}`);
    expect(dependencies.patient).toHaveBeenCalledWith("owner", expect.objectContaining({ whatsappConsent: false, emailConsent: false }), database);
  });
  it("does not process commands for a disabled binding", async () => {
    assistant.enabled = false; await send("2"); expect(dependencies.extract).not.toHaveBeenCalled(); expect(dependencies.finance).not.toHaveBeenCalled(); expect(job.status).toBe("canceled");
  });
  it("processes a verified Brazilian mobile alias without the ninth digit", async () => {
    await send("2", false, "whatsapp:+551199999999");
    expect(job.status).toBe("done");
    expect(state().operation).toBe("receita");
    expect(dependencies.finance).not.toHaveBeenCalled();
  });
  it("does not accept an unrelated phone with the same subscriber digits", async () => {
    await send("2", false, "whatsapp:+556199999999");
    expect(job.status).toBe("expired");
    expect(assistant.encryptedState).toBeNull();
  });
  it("does not save when the confirmation draft has expired", async () => {
    assistant.encryptedState = encryptSensitiveValue({ operation: "receita", fields: { description: "Sessão", value: "150,00", date: "11/11/2026" }, confirmationCode: "123ABC" });
    assistant.stateExpiresAt = new Date(Date.now() - 1);
    await send("CONFIRMAR 123ABC"); expect(dependencies.finance).not.toHaveBeenCalled(); expect(assistant.encryptedState).toBeNull();
  });
});
