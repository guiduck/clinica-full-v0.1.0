import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/errors/domain-errors";
import { decryptSensitiveValue } from "@/lib/security/encryption";
import type { ClinicalSourceRef } from "@/types/clinical-ai";
import { CLINICAL_INPUT_MAX, CLINICAL_SUMMARY_FIELDS } from "@/constants/clinical-ai";
import type { ClinicalSummaryContent } from "@/utils/validators/clinical-ai";

export const clinicalHash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
export const sourceHash = (sources: ClinicalSourceRef[]) => clinicalHash(sources);
export type ClinicalSource = { ref: ClinicalSourceRef; text?: string };
export type ClinicalSourceSelection = { kind: "session" | "longitudinal"; appointmentId?: string | null; periodDays: number | null };

export function decodeSourceSnapshot(value: Prisma.JsonValue): ClinicalSourceRef[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => Boolean(item && typeof item === "object" && !Array.isArray(item) && typeof item.id === "string" && typeof item.hash === "string" && typeof item.key === "string" && typeof item.date === "string" && typeof item.appointmentId === "string" && ["transcript", "evolution", "reviewed_summary"].includes(String(item.type)))) as unknown as ClinicalSourceRef[];
}

export async function loadClinicalSourceState(userId: string, patientId: string, client: Prisma.TransactionClient = prisma) {
  const owned = { userId, patientId };
  return Promise.all([
    client.clinicalTranscript.findMany({ where: { ...owned, deletedAt: null, encryptedText: { not: null } }, distinct: ["appointmentId"], orderBy: { version: "desc" }, select: { id: true, appointmentId: true, version: true, contentHash: true, appointment: { select: { startsAt: true } } } }),
    client.clinicalEvolution.findMany({ where: { ...owned, appointmentId: { not: null } }, select: { id: true, appointmentId: true, occurredAt: true, mood: true, encryptedPayload: true, versions: { where: { userId }, orderBy: { version: "desc" }, take: 1, select: { version: true } } } }),
    client.clinicalSummary.findMany({ where: { userId, patientId, kind: "session", status: "reviewed", appointmentId: { not: null }, encryptedReviewed: { not: null } }, distinct: ["appointmentId"], orderBy: { reviewedAt: "desc" }, select: { id: true, appointmentId: true, sourceHash: true, encryptedReviewed: true, appointment: { select: { startsAt: true } } } }),
  ]);
}

export async function collectClinicalSources(userId: string, patientId: string, selection: ClinicalSourceSelection, includeText = false, client: Prisma.TransactionClient = prisma, state?: Awaited<ReturnType<typeof loadClinicalSourceState>>): Promise<ClinicalSource[]> {
  const [allTranscripts, allEvolutions, reviewed] = state ?? await loadClinicalSourceState(userId, patientId, client);
  const transcripts = allTranscripts.filter((row) => selection.kind !== "session" || row.appointmentId === selection.appointmentId);
  const evolutions = allEvolutions.filter((row) => selection.kind !== "session" || row.appointmentId === selection.appointmentId);
  const since = selection.periodDays ? new Date(Date.now() - selection.periodDays * 86400_000) : null;
  const inPeriod = (date: Date) => !since || date >= since;
  const keyed = (rows: ClinicalSource[]) => rows.sort((a, b) => a.ref.date.localeCompare(b.ref.date) || a.ref.type.localeCompare(b.ref.type) || a.ref.id.localeCompare(b.ref.id)).map((row, index) => ({ ...row, ref: { ...row.ref, key: `S${index + 1}` } }));
  const transcriptSources: ClinicalSource[] = transcripts.map((row) => ({ ref: { key: "", type: "transcript", id: row.id, appointmentId: row.appointmentId, date: row.appointment.startsAt.toISOString(), version: row.version, hash: row.contentHash } }));
  const evolutionSources: ClinicalSource[] = evolutions.flatMap((row) => {
    if (!row.appointmentId) return [];
    let text: string | undefined;
    if (includeText) {
      const payload = decryptSensitiveValue<Record<string, string>>(row.encryptedPayload);
      text = Object.entries(payload).filter(([, value]) => value).map(([key, value]) => `${key}: ${value}`).join("\n");
      if (row.mood !== null) text += `\nHumor informado no registro: ${row.mood}/10.`;
    }
    return [{ ref: { key: "", type: "evolution" as const, id: row.id, appointmentId: row.appointmentId, date: row.occurredAt.toISOString(), version: row.versions[0]?.version ?? 0, hash: clinicalHash([row.encryptedPayload, row.mood, row.occurredAt.toISOString()]) }, text }];
  });
  if (selection.kind === "session") {
    const rows = keyed([...transcriptSources, ...evolutionSources]);
    if (includeText && transcripts[0]) {
      const source = await client.clinicalTranscript.findFirst({ where: { id: transcripts[0].id, userId, patientId, deletedAt: null }, select: { encryptedText: true } });
      const found = rows.find((row) => row.ref.type === "transcript");
      if (found && source?.encryptedText) found.text = decryptSensitiveValue<string>(source.encryptedText);
    }
    return rows;
  }
  const reviewedSources: ClinicalSource[] = reviewed.flatMap((row) => {
    if (!row.appointmentId || !row.appointment || !row.encryptedReviewed || !inPeriod(row.appointment.startsAt)) return [];
    const current = keyed([...transcriptSources, ...evolutionSources].filter((source) => source.ref.appointmentId === row.appointmentId)).map((source) => source.ref);
    if (sourceHash(current) !== row.sourceHash) return [];
    let text: string | undefined;
    if (includeText) {
      const content = decryptSensitiveValue<ClinicalSummaryContent>(row.encryptedReviewed);
      text = CLINICAL_SUMMARY_FIELDS.map(({ key, label }) => `${label}: ${content[key]}`).join("\n");
    }
    return [{ ref: { key: "", type: "reviewed_summary" as const, id: row.id, appointmentId: row.appointmentId, date: row.appointment.startsAt.toISOString(), version: null, hash: clinicalHash(row.encryptedReviewed) }, text }];
  });
  return keyed([...evolutionSources.filter((row) => inPeriod(new Date(row.ref.date))), ...reviewedSources]);
}

export function validateClinicalSources(sources: ClinicalSource[]) {
  if (!sources.length) throw new DomainError("VALIDATION", "Adicione uma transcrição ou registro à sessão. Para a síntese do acompanhamento, revise um resumo de sessão ou salve uma evolução profissional.");
  if (sources.length > 100) throw new DomainError("VALIDATION", "Este período possui mais de 100 fontes. Escolha um período menor para não omitir material.");
  if (sources.some((source) => !source.text?.trim())) throw new DomainError("VALIDATION", "Uma das fontes não está disponível. Recarregue o histórico antes de gerar.");
  if (sources.reduce((total, source) => total + (source.text?.length ?? 0), 0) > CLINICAL_INPUT_MAX) throw new DomainError("VALIDATION", "As fontes ultrapassam 240.000 caracteres. Escolha um período menor; o conteúdo não será cortado automaticamente.");
}
