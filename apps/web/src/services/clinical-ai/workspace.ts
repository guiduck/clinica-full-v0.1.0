import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/errors/domain-errors";
import { decryptSensitiveValue, encryptSensitiveValue } from "@/lib/security/encryption";
import { CLINICAL_AI_CONSENT_VERSION } from "@/constants/clinical-ai";
import type { ClinicalWorkspaceView, ClinicalSummaryView } from "@/types/clinical-ai";
import type { ClinicalSummaryContent, ClinicalTranscriptInput } from "@/utils/validators/clinical-ai";
import { clinicalHash, collectClinicalSources, loadClinicalSourceState, decodeSourceSnapshot, sourceHash, validateClinicalSources, type ClinicalSourceSelection } from "./sources";
import { requireClinicalConsent, requireClinicalPatient } from "./consent";
import { enqueueClinicalSummary } from "./summary-queue";

export async function getClinicalWorkspace(userId: string, patientId: string, appointmentId?: string): Promise<ClinicalWorkspaceView> {
  await requireClinicalPatient(userId, patientId);
  const [consent, appointments, transcripts, summaries, lastReviewed, audioJobs, selectedReviewed, selectedLatest] = await Promise.all([
    prisma.clinicalAiConsent.findFirst({ where: { userId, patientId } }),
    prisma.appointment.findMany({ where: { userId, patientId }, orderBy: { startsAt: "desc" }, take: 101, select: { id: true, startsAt: true, type: true, status: true, videoUrl: true } }),
    prisma.clinicalTranscript.findMany({ where: { userId, patientId, ...(appointmentId ? { appointmentId } : {}) }, orderBy: { version: "desc" }, take: 100, select: { id: true, appointmentId: true, version: true, source: true, createdAt: true, deletedAt: true } }),
    prisma.clinicalSummary.findMany({ where: { userId, patientId }, orderBy: { createdAt: "desc" }, take: 51 }),
    prisma.clinicalSummary.findFirst({ where: { userId, patientId, kind: "longitudinal", status: "reviewed" }, orderBy: { reviewedAt: "desc" } }),
    prisma.clinicalAudioJob.findMany({ where: { userId, patientId, ...(appointmentId ? { appointmentId } : {}) }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, appointmentId: true, status: true, createdAt: true, audioSeconds: true, errorCode: true } }),
    appointmentId ? prisma.clinicalSummary.findFirst({ where: { userId, patientId, appointmentId, kind: "session", status: "reviewed" }, orderBy: { reviewedAt: "desc" } }) : null,
    appointmentId ? prisma.clinicalSummary.findFirst({ where: { userId, patientId, appointmentId, kind: "session" }, orderBy: { createdAt: "desc" } }) : null,
  ]);
  const hasOlderAppointments = appointments.length > 100;
  appointments.splice(100);
  if (appointmentId && !appointments.some((row) => row.id === appointmentId)) {
    const selected = await prisma.appointment.findFirst({ where: { id: appointmentId, userId, patientId }, select: { id: true, startsAt: true, type: true, status: true, videoUrl: true } });
    if (selected) appointments.push(selected);
  }
  const visible = summaries.slice(0, 50);
  if (lastReviewed && !visible.some((row) => row.id === lastReviewed.id)) visible.push(lastReviewed);
  for (const selected of [selectedReviewed, selectedLatest]) {
    if (selected && !visible.some((row) => row.id === selected.id)) visible.push(selected);
  }
  const hashes = new Map<string, Promise<string>>();
  const sourceState = await loadClinicalSourceState(userId, patientId);
  const views = await Promise.all(visible.map(async (row): Promise<ClinicalSummaryView> => {
    const selection = { kind: row.kind as "session" | "longitudinal", appointmentId: row.appointmentId, periodDays: row.periodDays };
    const key = JSON.stringify(selection);
    if (!hashes.has(key)) hashes.set(key, collectClinicalSources(userId, patientId, selection, false, prisma, sourceState).then((sources) => sourceHash(sources.map((source) => source.ref))));
    const currentHash = await hashes.get(key)!;
    const encrypted = row.status === "reviewed" ? row.encryptedReviewed : row.encryptedDraft;
    return { id: row.id, kind: selection.kind, appointmentId: row.appointmentId, status: row.status, stale: currentHash !== row.sourceHash, createdAt: row.createdAt.toISOString(), reviewedAt: row.reviewedAt?.toISOString() ?? null, periodDays: row.periodDays, sources: decodeSourceSnapshot(row.sourceSnapshot), content: encrypted ? decryptSensitiveValue<ClinicalSummaryContent>(encrypted) : null, errorCode: row.errorCode };
  }));
  const currentConsent = consent?.version === CLINICAL_AI_CONSENT_VERSION;
  const evolutionAppointmentIds = sourceState[1].flatMap((row) => row.appointmentId ? [row.appointmentId] : []);
  const canGenerateLongitudinal = (await collectClinicalSources(userId, patientId, { kind: "longitudinal", periodDays: null }, false, prisma, sourceState)).length > 0;
  return { canGenerateLongitudinal, hasOlderAppointments, evolutionAppointmentIds, consent: { transcriptAllowed: Boolean(currentConsent && consent?.transcriptAllowed), aiAllowed: Boolean(currentConsent && consent?.aiAllowed), updatedAt: consent?.updatedAt.toISOString() ?? null }, appointments: appointments.map((row) => ({ ...row, startsAt: row.startsAt.toISOString() })), transcripts: transcripts.map(({ deletedAt, ...row }) => ({ ...row, createdAt: row.createdAt.toISOString(), deleted: Boolean(deletedAt) })), summaries: views, audioJobs: audioJobs.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })), aiReady: Boolean(process.env.OPENAI_API_KEY?.trim()), hasOlderSummaries: summaries.length > 50 };
}

export async function getClinicalTranscript(userId: string, patientId: string, appointmentId: string, version?: number) {
  await requireClinicalPatient(userId, patientId);
  const row = await prisma.clinicalTranscript.findFirst({ where: { userId, patientId, appointmentId, ...(version ? { version } : {}) }, orderBy: { version: "desc" } });
  if (version && (!row || row.deletedAt || !row.encryptedText)) throw new DomainError("NOT_FOUND", "O texto desta versão foi removido. O resumo mantém apenas a referência da fonte.");
  if (!row?.encryptedText) return { text: "", version: row?.version ?? 0, source: "manual" };
  return { text: decryptSensitiveValue<string>(row.encryptedText), version: row.version, source: row.source };
}

export async function saveClinicalTranscript(userId: string, patientId: string, input: ClinicalTranscriptInput) {
  await requireClinicalConsent(userId, patientId, "transcript");
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`clinical-ai:${patientId}`}))::text`;
    await requireClinicalConsent(userId, patientId, "transcript", tx);
    const appointment = await tx.appointment.findFirst({ where: { id: input.appointmentId, userId, patientId }, select: { id: true } });
    if (!appointment) throw new DomainError("NOT_FOUND", "Sessão não encontrada para este paciente.");
    const latest = await tx.clinicalTranscript.findFirst({ where: { userId, patientId, appointmentId: input.appointmentId }, orderBy: { version: "desc" }, select: { version: true } });
    if ((latest?.version ?? 0) !== input.expectedVersion) throw new DomainError("VALIDATION", "A transcrição mudou em outra janela. Recarregue a versão atual antes de salvar; seu texto não foi substituído.");
    if (input.audioJobId) {
      const audio = await tx.clinicalAudioJob.updateMany({ where: { id: input.audioJobId, userId, patientId, appointmentId: input.appointmentId, status: "draft" }, data: { status: "consumed", encryptedResult: null } });
      if (audio.count !== 1) throw new DomainError("VALIDATION", "O rascunho de áudio não está mais disponível. Recarregue antes de salvar.");
    }
    return tx.clinicalTranscript.create({ data: { userId, patientId, appointmentId: input.appointmentId, version: (latest?.version ?? 0) + 1, source: input.source, sourceRef: input.audioJobId ?? null, encryptedText: encryptSensitiveValue(input.text), contentHash: clinicalHash(input.text) }, select: { id: true, version: true } });
  });
}

export async function requestClinicalSummary(userId: string, patientId: string, selection: ClinicalSourceSelection) {
  const consent = await requireClinicalConsent(userId, patientId, "ai");
  if (!process.env.OPENAI_API_KEY?.trim()) throw new DomainError("CONFIGURATION", "A IA ainda não está configurada. A transcrição manual continua disponível.");
  if (selection.kind === "session") {
    const appointment = await prisma.appointment.findFirst({ where: { id: selection.appointmentId ?? "", userId, patientId }, select: { id: true } });
    if (!appointment) throw new DomainError("NOT_FOUND", "Sessão não encontrada para este paciente.");
  }
  const row = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`clinical-ai:${patientId}`}))::text`;
    const currentConsent = await requireClinicalConsent(userId, patientId, "ai", tx);
    if (currentConsent.updatedAt.getTime() !== consent.updatedAt.getTime()) throw new DomainError("VALIDATION", "As autorizações mudaram. Recarregue e confirme novamente a geração.");
    const sources = await collectClinicalSources(userId, patientId, selection, true, tx);
    validateClinicalSources(sources);
    const refs = sources.map((source) => source.ref);
    const hash = sourceHash(refs);
    const active = await tx.clinicalSummary.findFirst({ where: { userId, patientId, kind: selection.kind, appointmentId: selection.kind === "session" ? selection.appointmentId : null, status: { in: ["queued", "processing"] } }, select: { id: true, sourceHash: true, periodDays: true } });
    if (active) {
      if (active.sourceHash === hash && active.periodDays === selection.periodDays) return { id: active.id };
      throw new DomainError("VALIDATION", "Já existe uma geração deste tipo em andamento. Aguarde ou descarte o pedido anterior.");
    }
    return tx.clinicalSummary.create({ data: { userId, patientId, kind: selection.kind, consentUpdatedAt: consent.updatedAt, appointmentId: selection.kind === "session" ? selection.appointmentId : null, periodDays: selection.kind === "longitudinal" ? selection.periodDays : null, sourceSnapshot: refs as unknown as Prisma.InputJsonValue, sourceHash: hash, encryptedInput: encryptSensitiveValue(sources.map((source) => ({ source: source.ref.key, type: source.ref.type, date: source.ref.date, text: source.text }))) }, select: { id: true } });
  }, { timeout: 15_000 });
  let enqueueTimer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      enqueueClinicalSummary(row.id),
      new Promise<void>((resolve) => { enqueueTimer = setTimeout(resolve, 2000); }),
    ]);
  } catch { /* PostgreSQL remains the durable queue. */ }
  finally { if (enqueueTimer) clearTimeout(enqueueTimer); }
  return row;
}

export async function reviewClinicalSummary(userId: string, patientId: string, summaryId: string, content: ClinicalSummaryContent) {
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`clinical-ai:${patientId}`}))::text`;
    const consent = await requireClinicalConsent(userId, patientId, "ai", tx);
    const row = await tx.clinicalSummary.findFirst({ where: { id: summaryId, userId, patientId, status: "draft" } });
    if (!row || row.consentUpdatedAt?.getTime() !== consent.updatedAt.getTime()) throw new DomainError("NOT_FOUND", "Rascunho não disponível para revisão com as autorizações atuais.");
    const current = await collectClinicalSources(userId, patientId, { kind: row.kind as "session" | "longitudinal", appointmentId: row.appointmentId, periodDays: row.periodDays }, false, tx);
    if (sourceHash(current.map((source) => source.ref)) !== row.sourceHash) throw new DomainError("VALIDATION", "As fontes mudaram. Gere um novo rascunho antes de aprovar esta síntese.");
    const saved = await tx.clinicalSummary.updateMany({ where: { id: row.id, userId, patientId, status: "draft" }, data: { status: "reviewed", encryptedReviewed: encryptSensitiveValue(content), encryptedDraft: null, encryptedInput: null, reviewedAt: new Date() } });
    if (saved.count !== 1) throw new DomainError("VALIDATION", "O rascunho mudou ou foi cancelado. Recarregue antes de confirmar.");
  }, { timeout: 15_000 });
}

export async function discardClinicalSummary(userId: string, patientId: string, summaryId: string) {
  await requireClinicalPatient(userId, patientId);
  const changed = await prisma.clinicalSummary.updateMany({ where: { id: summaryId, userId, patientId, status: { in: ["queued", "processing", "draft", "failed"] } }, data: { status: "canceled", encryptedInput: null, encryptedDraft: null, completedAt: new Date() } });
  if (changed.count !== 1) throw new DomainError("VALIDATION", "Esta versão não pode ser descartada. Registros já revisados são preservados.");
}

export async function deleteClinicalTranscripts(userId: string, patientId: string, appointmentId: string) {
  await requireClinicalPatient(userId, patientId);
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`clinical-ai:${patientId}`}))::text`;
    const appointment = await tx.appointment.findFirst({ where: { id: appointmentId, userId, patientId }, select: { id: true } });
    if (!appointment) throw new DomainError("NOT_FOUND", "Sessão não encontrada para este paciente.");
    await tx.clinicalTranscript.updateMany({ where: { userId, patientId, appointmentId }, data: { encryptedText: null, deletedAt: new Date() } });
    await tx.clinicalSummary.updateMany({ where: { userId, patientId, status: { in: ["queued", "processing", "draft"] } }, data: { status: "canceled", encryptedInput: null, encryptedDraft: null, completedAt: new Date(), errorCode: "SOURCE_REMOVED" } });
    await tx.clinicalAudioJob.updateMany({ where: { userId, patientId, appointmentId, status: { in: ["uploading", "queued", "processing", "draft"] } }, data: { status: "canceled", encryptedResult: null, completedAt: new Date(), errorCode: "SOURCE_REMOVED" } });
  });
}
