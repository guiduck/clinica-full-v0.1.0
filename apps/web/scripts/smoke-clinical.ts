import "./load-script-env";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

let checkpoint = "local-guard";

/** This smoke uses only a local database and a newly created synthetic owner. */
async function main() {
  assert.notEqual(process.env.NODE_ENV, "production", "Este smoke é exclusivo do desenvolvimento local.");
  const database = new URL(process.env.DATABASE_URL || "");
  assert(["localhost", "127.0.0.1"].includes(database.hostname), "Este smoke só aceita PostgreSQL local.");
  assert(["postgres:", "postgresql:"].includes(database.protocol), "Este smoke exige PostgreSQL.");
  assert.equal(database.pathname, "/clinica_agil", "Confirme o banco local deste projeto antes de executar o smoke.");
  database.hostname = "127.0.0.1";
  process.env.DATABASE_URL = database.toString();
  // Do not connect to an existing Redis or consume any real queued work.
  process.env.REDIS_URL = "";
  process.env.OPENAI_API_KEY = "synthetic-smoke-clinical-only";
  process.env.OPENAI_CLINICAL_SUMMARY_MODEL = "gpt-4.1-mini";

  const { prisma } = await import("@/lib/prisma");
  const workspace = await import("@/services/clinical-ai/workspace");
  const { saveClinicalConsent } = await import("@/services/clinical-ai/consent");
  const { processClinicalSummary } = await import("@/services/clinical-ai/summary-processor");
  const { closeClinicalSummaryQueue } = await import("@/services/clinical-ai/summary-queue");
  const { decryptSensitiveValue, encryptSensitiveValue } = await import("@/lib/security/encryption");
  const { CLINICAL_SUMMARY_FIELDS } = await import("@/constants/clinical-ai");
  const { clinicalSummaryContentSchema } = await import("@/utils/validators/clinical-ai");
  const suffix = randomBytes(8).toString("hex");
  const fixtureEmail = `smoke-clinical-${suffix}@example.invalid`;
  const marker = `SOURCE_PRIVATE_SYNTHETIC_${suffix}`;
  const sourceText = (revision: string) => `Pessoa: relato inteiramente fictício para validação ${marker} ${revision}. Profissional: observação sintética, sem dados reais.`;
  const fixtureName = "Profissional fictício do smoke clínico";
  let userId: string | null = null;
  let patientId: string | null = null;
  let providerRequests = 0;
  let cleanupFailed = false;
  const originalFetch = globalThis.fetch;
  const originalConsole = { log: console.log, info: console.info, warn: console.warn, error: console.error };
  const capturedLogs: string[] = [];
  const privateMarkers = [marker, fixtureEmail, fixtureName, "Paciente fictício do smoke clínico", process.env.SENSITIVE_DATA_ENCRYPTION_KEY || ""].filter(Boolean);
  for (const method of ["log", "info", "warn", "error"] as const) {
    console[method] = (...args: unknown[]) => {
      capturedLogs.push(args.map((value) => {
        if (typeof value === "string") return value;
        if (value instanceof Error) return `${value.name}:${value.message}\n${value.stack || ""}`;
        try { return JSON.stringify(value); } catch { return "[nonserializable]"; }
      }).join(" "));
    };
  }
  const providerContent = clinicalSummaryContentSchema.parse(Object.fromEntries(CLINICAL_SUMMARY_FIELDS.map(({ key }) => [key, "Informação inteiramente sintética, sujeita à revisão humana [S1]."])));
  globalThis.fetch = async (input, options) => {
    const address = input instanceof Request ? input.url : String(input);
    assert.equal(address, "https://api.openai.com/v1/responses", "Nenhum outro endpoint externo pode ser acessado por este smoke.");
    assert.equal(options?.method, "POST");
    const request = JSON.parse(String(options.body)) as { store: boolean; model: string; input: string };
    assert.equal(request.store, false);
    assert.equal(request.model, "gpt-4.1-mini");
    assert(!request.input.includes(fixtureName) && !request.input.includes(fixtureEmail), "Metadados da conta não devem ser enviados como fonte clínica.");
    providerRequests += 1;
    return Response.json({ output: [{ content: [{ type: "output_text", text: JSON.stringify(providerContent) }] }], usage: { input_tokens: 1000, input_tokens_details: { cached_tokens: 100 }, output_tokens: 200 } }, { headers: { "x-request-id": `req_smoke_clinical_${providerRequests}` } });
  };

  try {
    checkpoint = "synthetic-fixture";
    const user = await prisma.user.create({ data: { name: fixtureName, email: fixtureEmail, emailVerifiedAt: new Date() }, select: { id: true } });
    userId = user.id;
    const patient = await prisma.patient.create({ data: { userId, name: "Paciente fictício do smoke clínico", phone: "11900000001", normalizedPhone: "11900000001" }, select: { id: true } });
    patientId = patient.id;
    const startsAt = new Date(Date.now() - 60 * 60_000);
    const appointment = await prisma.appointment.create({ data: { userId, patientId, startsAt, endsAt: new Date(startsAt.getTime() + 50 * 60_000), status: "realizada", type: "Sessão fictícia de validação" }, select: { id: true } });
    const writeTranscript = (expectedVersion: number, revision: string) => workspace.saveClinicalTranscript(user.id, patient.id, { appointmentId: appointment.id, expectedVersion, source: "manual", text: sourceText(revision) });
    const summarySelection = { kind: "session" as const, appointmentId: appointment.id, periodDays: null };
    const reviewContent = { ...providerContent, overview: "Texto fictício editado e confirmado pelo profissional [S1]." };
    const assertNoAutomaticEvolution = async () => assert.equal(await prisma.clinicalEvolution.count({ where: { userId: user.id } }), 0, "IA não pode criar uma evolução profissional automaticamente.");

    checkpoint = "consent-and-cipher";
    await assert.rejects(() => writeTranscript(0, "initial"), { code: "VALIDATION" });
    await saveClinicalConsent(userId, patientId, { transcriptAllowed: true, aiAllowed: true });
    const first = await writeTranscript(0, "version-1");
    assert.equal(first.version, 1);
    const encrypted = await prisma.clinicalTranscript.findUniqueOrThrow({ where: { id: first.id } });
    assert(encrypted.encryptedText?.startsWith("v1."));
    assert(!encrypted.encryptedText.includes(marker));
    assert.equal(decryptSensitiveValue<string>(encrypted.encryptedText), sourceText("version-1"));
    assert.equal((await workspace.getClinicalTranscript(userId, patientId, appointment.id)).text, sourceText("version-1"));

    checkpoint = "real-version-cas";
    const concurrent = await Promise.allSettled([writeTranscript(1, "concurrent-a"), writeTranscript(1, "concurrent-b")]);
    assert.equal(concurrent.filter((result) => result.status === "fulfilled").length, 1);
    const conflict = concurrent.find((result) => result.status === "rejected");
    assert(conflict && conflict.status === "rejected" && conflict.reason?.code === "VALIDATION");
    assert.equal((await workspace.getClinicalTranscript(userId, patientId, appointment.id)).version, 2);
    assert.equal(await prisma.clinicalTranscript.count({ where: { userId } }), 2);

    checkpoint = "source-changed-before-provider";
    const outdated = await workspace.requestClinicalSummary(userId, patientId, summarySelection);
    assert.equal((await prisma.clinicalSummary.findUniqueOrThrow({ where: { id: outdated.id } })).status, "queued");
    await writeTranscript(2, "version-3");
    await processClinicalSummary(outdated.id);
    assert.equal((await prisma.clinicalSummary.findUniqueOrThrow({ where: { id: outdated.id } })).errorCode, "SOURCE_CHANGED");
    assert.equal(providerRequests, 0);
    assert.equal(await prisma.aiUsageEvent.count({ where: { userId } }), 0);

    checkpoint = "queued-draft-human-review";
    const session = await workspace.requestClinicalSummary(userId, patientId, summarySelection);
    assert.equal((await workspace.requestClinicalSummary(userId, patientId, summarySelection)).id, session.id, "Pedidos concorrentes idênticos devem reutilizar a geração ativa.");
    await processClinicalSummary(session.id);
    const draft = await prisma.clinicalSummary.findUniqueOrThrow({ where: { id: session.id } });
    assert.equal(draft.status, "draft"); assert.equal(draft.encryptedReviewed, null); assert.equal(draft.encryptedInput, null);
    assert(draft.encryptedDraft && !draft.encryptedDraft.includes(providerContent.overview));
    assert.deepEqual(decryptSensitiveValue(draft.encryptedDraft), providerContent);
    await assertNoAutomaticEvolution();
    await workspace.reviewClinicalSummary(userId, patientId, session.id, reviewContent);
    const reviewed = await prisma.clinicalSummary.findUniqueOrThrow({ where: { id: session.id } });
    assert.equal(reviewed.status, "reviewed"); assert(reviewed.reviewedAt); assert.equal(reviewed.encryptedDraft, null);
    assert(reviewed.encryptedReviewed); assert.deepEqual(decryptSensitiveValue(reviewed.encryptedReviewed), reviewContent);
    await assertNoAutomaticEvolution();

    checkpoint = "longitudinal-reviewed-sources";
    const longitudinal = await workspace.requestClinicalSummary(userId, patientId, { kind: "longitudinal", periodDays: 90 });
    await processClinicalSummary(longitudinal.id);
    assert.equal((await prisma.clinicalSummary.findUniqueOrThrow({ where: { id: longitudinal.id } })).status, "draft");
    await workspace.reviewClinicalSummary(userId, patientId, longitudinal.id, reviewContent);
    const view = await workspace.getClinicalWorkspace(userId, patientId, appointment.id);
    assert(view.summaries.some((row) => row.id === longitudinal.id && row.status === "reviewed" && !row.stale));
    assert(view.summaries.find((row) => row.id === longitudinal.id)?.sources.every((source) => source.type === "reviewed_summary"));
    await assertNoAutomaticEvolution();

    checkpoint = "changed-source-blocks-approval";
    const staleDraft = await workspace.requestClinicalSummary(userId, patientId, summarySelection);
    await processClinicalSummary(staleDraft.id);
    await writeTranscript(3, "version-4");
    await assert.rejects(() => workspace.reviewClinicalSummary(user.id, patient.id, staleDraft.id, reviewContent), { code: "VALIDATION" });
    const changedView = await workspace.getClinicalWorkspace(userId, patientId, appointment.id);
    assert(changedView.summaries.some((row) => row.id === staleDraft.id && row.stale));
    assert(changedView.summaries.some((row) => row.id === session.id && row.status === "reviewed" && row.stale));
    assert(changedView.summaries.some((row) => row.id === longitudinal.id && row.status === "reviewed" && row.stale));

    checkpoint = "ownership";
    for (const read of [() => workspace.getClinicalWorkspace("smoke-intruder", patient.id), () => workspace.getClinicalTranscript("smoke-intruder", patient.id, appointment.id), () => workspace.deleteClinicalTranscripts("smoke-intruder", patient.id, appointment.id)]) {
      await assert.rejects(read, { code: "NOT_FOUND" });
    }

    checkpoint = "delete-reinsert-version-fence";
    await workspace.deleteClinicalTranscripts(userId, patientId, appointment.id);
    const removed = await workspace.getClinicalTranscript(userId, patientId, appointment.id);
    assert.equal(removed.text, ""); assert.equal(removed.version, 4);
    await assert.rejects(() => writeTranscript(0, "stale-after-delete"), { code: "VALIDATION" });
    await assert.rejects(() => workspace.getClinicalTranscript(user.id, patient.id, appointment.id, 4), { code: "NOT_FOUND" });
    const tombstones = await prisma.clinicalTranscript.findMany({ where: { userId, appointmentId: appointment.id } });
    assert(tombstones.every((row) => row.encryptedText === null && row.deletedAt));
    const restored = await writeTranscript(4, "version-5");
    assert.equal(restored.version, 5);
    assert.equal((await prisma.clinicalSummary.findUniqueOrThrow({ where: { id: session.id } })).status, "reviewed", "Remover fontes não apaga a revisão profissional anterior.");

    checkpoint = "consent-revoke-and-regrant";
    const canceled = await workspace.requestClinicalSummary(userId, patientId, summarySelection);
    const consent = await prisma.clinicalAiConsent.findFirstOrThrow({ where: { userId, patientId } });
    const audio = await prisma.clinicalAudioJob.create({ data: { userId, patientId, appointmentId: appointment.id, consentUpdatedAt: consent.updatedAt, status: "draft", contentType: "audio/mpeg", sizeBytes: 1, encryptedResult: encryptSensitiveValue({ text: "Rascunho de áudio fictício." }) }, select: { id: true } });
    await saveClinicalConsent(userId, patientId, { transcriptAllowed: false, aiAllowed: false });
    const canceledSummary = await prisma.clinicalSummary.findUniqueOrThrow({ where: { id: canceled.id } });
    assert.equal(canceledSummary.status, "canceled"); assert.equal(canceledSummary.encryptedInput, null); assert.equal(canceledSummary.encryptedDraft, null);
    const canceledAudio = await prisma.clinicalAudioJob.findUniqueOrThrow({ where: { id: audio.id } });
    assert.equal(canceledAudio.status, "canceled"); assert.equal(canceledAudio.encryptedResult, null);
    await assert.rejects(() => writeTranscript(5, "not-authorized"), { code: "VALIDATION" });
    await saveClinicalConsent(userId, patientId, { transcriptAllowed: true, aiAllowed: true });
    await processClinicalSummary(canceled.id);
    assert.equal(providerRequests, 3, "Revogar e conceder novamente não reativa pedidos cancelados.");
    await assertNoAutomaticEvolution();

    checkpoint = "durable-ai-ledger-and-private-logs";
    const ledger = await prisma.aiUsageEvent.findMany({ where: { userId } });
    assert.equal(ledger.length, 3);
    assert(ledger.every((row) => row.source === "clinical_summary" && row.status === "succeeded" && row.estimatedCostUsd && Number(row.estimatedCostUsd.toString()) > 0));
    assert.equal(ledger.filter((row) => row.operation === "session_summary").length, 2);
    assert.equal(ledger.filter((row) => row.operation === "patient_followup_summary").length, 1);
    assert(!JSON.stringify(ledger).includes(marker));
    assert(privateMarkers.every((value) => capturedLogs.every((entry) => !entry.includes(value))), "O fluxo não deve registrar texto clínico, identificação ou segredos nos logs.");
  } finally {
    try {
      if (userId) {
        const owner = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, name: true } });
        if (owner) {
          assert.equal(owner.email, fixtureEmail); assert.equal(owner.name, fixtureName);
          assert(owner.email.startsWith("smoke-clinical-") && owner.email.endsWith("@example.invalid"));
          await prisma.aiUsageEvent.deleteMany({ where: { userId } });
          await prisma.appointment.deleteMany({ where: { userId } });
          await prisma.user.delete({ where: { id: userId } });
        }
      }
    } catch { cleanupFailed = true; }
    try { await closeClinicalSummaryQueue(); } catch { cleanupFailed = true; }
    await prisma.$disconnect().catch(() => { cleanupFailed = true; });
    globalThis.fetch = originalFetch;
    Object.assign(console, originalConsole);
    if (cleanupFailed) { checkpoint = "fixture-cleanup"; throw new Error("FIXTURE_CLEANUP_FAILED"); }
  }
  console.info("PASS — PostgreSQL local: transcrição cifrada, CAS concorrente, remoção/reinserção versionada, IA em rascunho, revisão humana, resumo longitudinal, fontes alteradas, isolamento e revogação.");
  console.info("PASS — Livro de IA real com 3 respostas simuladas; nenhuma evolução automática, nenhum dado clínico nos logs, nenhum request externo e fixture própria removida.");
}

void main().catch(() => {
  console.error(`Smoke clínico falhou na etapa segura: ${checkpoint}. Nenhum texto clínico, credencial ou erro interno foi exibido.`);
  process.exitCode = 1;
});
