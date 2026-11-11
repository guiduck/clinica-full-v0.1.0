import { prisma } from "@/lib/prisma";
import { DomainError } from "@/lib/errors/domain-errors";
import { formatBrazilianDate } from "@/utils/formatters";
import { saveGeneratedDocument } from "./patient-documents";

export async function listReceiptPayments(userId: string, patientId: string) {
  return prisma.financeEntry.findMany({ where: { userId, patientId, type: "receita", status: "efetivado" },
    select: { id: true, description: true, valueCents: true, effectiveAt: true }, orderBy: { effectiveAt: "desc" }, take: 100 });
}

export async function generatePaymentReceipt(userId: string, patientId: string, entryId: string) {
  const [entry, professional] = await Promise.all([
    prisma.financeEntry.findFirst({ where: { id: entryId, userId, patientId, type: "receita", status: "efetivado" }, include: { patient: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { name: true, cpf: true, council: true } }),
  ]);
  if (!professional || !entry?.patient || !entry.effectiveAt) throw new DomainError("VALIDATION", "Selecione uma receita efetivada deste paciente.");
  const amount = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(entry.valueCents / 100);
  return saveGeneratedDocument(userId, {
    patientId, title: `Recibo — ${formatBrazilianDate(entry.effectiveAt)}`,
    content: `RECIBO INTERNO DE PAGAMENTO\n\nProfissional: ${professional.name}\nRegistro profissional: ${professional.council ?? "não informado"}\nCPF do profissional: ${professional.cpf ?? "não informado"}\n\nRecebi de ${entry.patient.name}${entry.patient.cpf ? `, CPF ${entry.patient.cpf}` : ""}, a importância de ${amount}, referente a ${entry.description}.\n\nPagamento efetivado em: ${formatBrazilianDate(entry.effectiveAt)}\nIdentificador do lançamento: ${entry.id}\n\nEmitido em ${formatBrazilianDate(new Date())}.\n\n${professional.name}\n\nEste recibo registra um pagamento no aplicativo. Não substitui nota fiscal nem a emissão obrigatória no Receita Saúde ou em outro sistema fiscal aplicável.`,
  }, { receipt: true });
}

export async function listIssuedReceipts(userId: string) {
  const documents = await prisma.patientDocument.findMany({ where: { userId, archivedAt: null, events: { some: { kind: "receipt_issued" } } },
    select: { id: true, title: true, createdAt: true, patient: { select: { name: true, id: true } } }, orderBy: { createdAt: "desc" }, take: 100 });
  return documents.map((document) => ({ id: document.id, title: document.title, patientId: document.patient.id, patientName: document.patient.name, createdAt: document.createdAt.toISOString() }));
}
