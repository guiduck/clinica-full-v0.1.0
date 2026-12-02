import "./load-script-env";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { LEGAL_VERSION } from "@/constants/legal";

const base = new URL(process.env.SMOKE_APP_URL || "http://127.0.0.1:3012");
const database = new URL(process.env.DATABASE_URL!);
for (const target of [base, database]) {
  assert(["127.0.0.1", "localhost"].includes(target.hostname), "Este smoke só pode usar app e banco locais.");
}

async function main() {
  const user = await prisma.user.create({ data: {
    name: "Profissional de validação", email: `smoke-pages-${randomBytes(8).toString("hex")}@example.invalid`,
    emailVerifiedAt: new Date(), legalAcceptances: { create: { version: LEGAL_VERSION } },
    uiPreference: { create: { onboardingCompletedAt: new Date() } },
  } });
  try {
    const patient = await prisma.patient.create({ data: { userId: user.id, name: "Paciente de validação de páginas", phone: "11999999999", normalizedPhone: "11999999999" } });
    const token = randomBytes(32).toString("base64url");
    await prisma.session.create({ data: { userId: user.id, tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt: new Date(Date.now() + 600_000) } });
    const headers = { Cookie: `${process.env.SESSION_COOKIE_NAME || "clinica_session"}=${token}` };
    const cases = [
      ["/financeiro", "Financeiro"],
      ["/financeiro/previsibilidade", "Previsibilidade financeira"],
      [`/pacientes/${patient.id}`, patient.name],
      ["/configuracoes?tab=seguranca", "Senha do aplicativo"],
    ];
    for (const [path, expected] of cases) {
      const response = await fetch(new URL(path, base), { headers, redirect: "manual", signal: AbortSignal.timeout(45_000) });
      assert.equal(response.status, 200, `${path}: HTTP ${response.status}`);
      const html = await response.text();
      assert(html.includes(expected), `${path}: conteúdo principal ausente`);
      assert(!html.includes("Não foi possível carregar esta página"), `${path}: error boundary ativo`);
      console.info(`OK — ${path.replace(patient.id, ":patientId")}: HTTP 200 e conteúdo principal`);
    }
  } finally {
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
}

void main().catch((error: unknown) => {
  if (error instanceof assert.AssertionError) console.error(error.message);
  else if (error && typeof error === "object" && "code" in error && /^P\d{4}$/.test(String(error.code))) console.error(`Código Prisma: ${error.code}`);
  console.error("Smoke de páginas falhou. Consulte o log local do servidor; dados internos não foram exibidos.");
  process.exitCode = 1;
});
