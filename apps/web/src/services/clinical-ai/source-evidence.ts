import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/errors/domain-errors";
import { decryptSensitiveValue } from "@/lib/security/encryption";
import { CLINICAL_SUMMARY_FIELDS, CLINICAL_TRANSCRIPT_MAX } from "@/constants/clinical-ai";
import { clinicalSummaryContentSchema } from "@/utils/validators/clinical-ai";
import { formatBrazilianDate, formatTime24 } from "@/utils/formatters";
import type { ClinicalSourceRef } from "@/types/clinical-ai";
import { clinicalHash } from "./sources";
import { requireClinicalPatient } from "./consent";

const identifier = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/);
const sourceReferenceSchema = z.object({
  key: identifier,
  type: z.enum(["transcript", "evolution", "reviewed_summary"]),
  id: identifier,
  appointmentId: identifier,
  date: z.string().datetime({ offset: true }),
  version: z.number().int().nonnegative().max(2_147_483_647).nullable(),
  hash: z.string().regex(/^[a-f\d]{64}$/i).transform((value) => value.toLowerCase()),
}).strict().refine((value) => value.type !== "transcript" || (value.version !== null && value.version > 0))
  .refine((value) => value.type !== "reviewed_summary" || value.version === null || value.version === 0);

const evolutionFields = [
  { key: "free", label: "Registro livre" }, { key: "subjective", label: "Subjetivo" },
  { key: "objective", label: "Objetivo" }, { key: "assessment", label: "Avaliação registrada" },
  { key: "plan", label: "Plano registrado" },
] as const;
const field = z.string().max(10_000).optional().default("");
const evolutionPayloadSchema = z.object({ free: field, subjective: field, objective: field, assessment: field, plan: field }).strict();
type VersionPayload = { encryptedPayload: string; mood: number | null };

function unavailable(): never {
  throw new DomainError("NOT_FOUND", "Esta versão da fonte não está disponível. Ela pode ter sido removida ou não corresponder à referência da síntese.");
}
function evolutionText(payload: VersionPayload) {
  const parsed = evolutionPayloadSchema.safeParse(decryptSensitiveValue<unknown>(payload.encryptedPayload));
  if (!parsed.success) throw new DomainError("VALIDATION", "Não foi possível abrir o conteúdo completo desta fonte.");
  const sections = evolutionFields.map(({ key, label }) => `${label}:\n${parsed.data[key] || "Não registrado."}`);
  const mood = payload.mood === null ? "Não informado." : `${payload.mood}/10`;
  return [...sections, `Humor registrado:\n${mood}`].join("\n\n");
}
function versionMatches(value: VersionPayload, ref: ClinicalSourceRef) {
  return clinicalHash([value.encryptedPayload, value.mood, ref.date]) === ref.hash;
}

async function transcriptSource(userId: string, patientId: string, ref: ClinicalSourceRef) {
  const row = await prisma.clinicalTranscript.findFirst({ where: { id: ref.id, userId, patientId, appointmentId: ref.appointmentId, version: ref.version!, deletedAt: null }, select: { version: true, encryptedText: true, contentHash: true, deletedAt: true } });
  if (!row || row.deletedAt || !row.encryptedText || row.contentHash !== ref.hash || row.version !== ref.version) unavailable();
  const parsed = z.string().min(1).max(CLINICAL_TRANSCRIPT_MAX).safeParse(decryptSensitiveValue<unknown>(row.encryptedText));
  if (!parsed.success || clinicalHash(parsed.data) !== ref.hash) unavailable();
  return { title: `Transcrição · versão ${row.version}`, text: parsed.data };
}

async function evolutionSource(userId: string, patientId: string, ref: ClinicalSourceRef) {
  const row = await prisma.clinicalEvolution.findFirst({ where: { id: ref.id, userId, patientId, appointmentId: ref.appointmentId }, select: { id: true, encryptedPayload: true, mood: true, versions: { where: { userId }, orderBy: { version: "desc" }, take: 1, select: { version: true } } } });
  if (!row) unavailable();
  const requested = ref.version ?? 0;
  const historical = await prisma.clinicalEvolutionVersion.findFirst({ where: { evolutionId: row.id, userId, version: requested > 0 ? requested : 1 }, select: { version: true, encryptedPayload: true, mood: true } });
  let payload: VersionPayload;
  if (historical) {
    if (!versionMatches(historical, ref)) unavailable();
    payload = historical;
  } else {
    const latestVersion = row.versions[0]?.version ?? 0;
    const matchesVersion = requested > 0 ? latestVersion === requested : latestVersion === 0;
    if (!matchesVersion || !versionMatches(row, ref)) unavailable();
    payload = row;
  }
  const suffix = requested > 0 ? `versão ${requested}` : "versão legada preservada";
  return { title: `Registro profissional · ${suffix}`, text: evolutionText(payload) };
}

async function reviewedSource(userId: string, patientId: string, ref: ClinicalSourceRef) {
  const row = await prisma.clinicalSummary.findFirst({ where: { id: ref.id, userId, patientId, appointmentId: ref.appointmentId, kind: "session", status: "reviewed", encryptedReviewed: { not: null } }, select: { status: true, encryptedReviewed: true } });
  if (!row || row.status !== "reviewed" || !row.encryptedReviewed || clinicalHash(row.encryptedReviewed) !== ref.hash) unavailable();
  const parsed = clinicalSummaryContentSchema.safeParse(decryptSensitiveValue<unknown>(row.encryptedReviewed));
  if (!parsed.success) throw new DomainError("VALIDATION", "Não foi possível abrir o conteúdo completo desta síntese revisada.");
  return { title: "Síntese de sessão revisada", text: CLINICAL_SUMMARY_FIELDS.map(({ key, label }) => `${label}:\n${parsed.data[key] || "Não registrado."}`).join("\n\n") };
}

/** A read requires ownership, exact source identity and its saved content hash. */
export async function getClinicalSourceEvidence(userId: string, patientId: string, input: unknown) {
  const parsed = sourceReferenceSchema.safeParse(input);
  if (!identifier.safeParse(patientId).success || !parsed.success) throw new DomainError("VALIDATION", "A referência da fonte é inválida. Reabra o histórico da síntese.");
  const ref = parsed.data;
  await requireClinicalPatient(userId, patientId);
  const appointment = await prisma.appointment.findFirst({ where: { id: ref.appointmentId, userId, patientId }, select: { id: true } });
  if (!appointment) unavailable();
  let content: { title: string; text: string };
  if (ref.type === "transcript") content = await transcriptSource(userId, patientId, ref);
  else if (ref.type === "evolution") content = await evolutionSource(userId, patientId, ref);
  else content = await reviewedSource(userId, patientId, ref);
  return { title: `${content.title} · ${formatBrazilianDate(ref.date)} às ${formatTime24(ref.date)}`, text: content.text, source: ref };
}
