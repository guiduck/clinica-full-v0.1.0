import { requireUser } from "@/lib/auth/require-user";
import { AppShell } from "@/components/appShell";
import { getUserUiPreference } from "@/services/ui-preferences/ui-preferences";
import { getAppShellView } from "@/services/app-shell/app-shell";
import { searchPatients } from "@/services/patients/patients";
import { getWhatsAppConfig, isWhatsAppSandbox } from "@/services/notifications/whatsapp-config";
import { prisma } from "@/lib/prisma";
import { LEGAL_VERSION } from "@/constants/legal";
import { redirect } from "next/navigation";

export default async function PrivateLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await requireUser();
  const acceptance = await prisma.legalAcceptance.findUnique({ where: { userId_version: { userId: user.id, version: LEGAL_VERSION } } });
  if (!acceptance) redirect("/aceite");
  const [preference, shell, patients] = await Promise.all([
    getUserUiPreference(user.id),
    getAppShellView(user.id),
    searchPatients(user.id),
  ]);
  const templateSchedulingAvailable = Boolean(getWhatsAppConfig()) && !isWhatsAppSandbox();

  return (
    <AppShell
      userName={user.name}
      isAdmin={user.isAdmin}
      shell={shell}
      appointmentPatients={patients.map((patient) => ({
        id: patient.id,
        name: patient.name,
        hasCompleteFinancialProfile: Boolean(patient.financialProfile?.isComplete),
        email: patient.email,
        phone: patient.phone,
        emailConsent: patient.emailConsent,
        whatsappConsent: patient.whatsappConsent,
      }))}
      whatsappConfigured={templateSchedulingAvailable}
      whatsappTemplateSchedulingAvailable={templateSchedulingAvailable}
      initialStep={preference.onboardingStep}
      initiallyOpen={!preference.onboardingCompletedAt && !preference.onboardingSkippedAt}
    >
      {children}
    </AppShell>
  );
}
