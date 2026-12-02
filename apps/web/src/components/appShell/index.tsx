"use client";

import { OnboardingTour } from "@/components/onboardingTour";
import { AppointmentComposerProvider } from "@/components/appointmentComposer";
import { FinanceEntryComposerProvider } from "@/components/financeEntryComposer";
import { MessageComposerProvider } from "@/components/messageComposer";
import { Tooltip } from "@/components/tooltip";
import type { AppShellProps } from "@/types/app-shell";
import { AppHeader } from "./app-header";
import { AppNavigation } from "./app-navigation";

function AppShellComponent({
  children,
  userName,
  isAdmin = false,
  shell,
  appointmentPatients = [],
  whatsappConfigured = false,
  whatsappTemplateSchedulingAvailable = true,
  initialStep,
  initiallyOpen,
}: AppShellProps) {
  return (
    <FinanceEntryComposerProvider
      patients={appointmentPatients.map(({ id, name }) => ({ id, name }))}
    >
      <MessageComposerProvider
        professionalName={userName}
        templateSchedulingAvailable={whatsappTemplateSchedulingAvailable}
        patients={appointmentPatients.map((patient) => ({
          id: patient.id,
          name: patient.name,
          email: patient.email,
          phone: patient.phone,
          emailConsent: patient.emailConsent,
          whatsappConsent: patient.whatsappConsent,
        }))}
      >
        <AppointmentComposerProvider
          patients={[...appointmentPatients]}
          whatsappConfigured={whatsappConfigured}
        >
          <OnboardingTour.Provider initialStep={initialStep} initiallyOpen={initiallyOpen}>
            <Tooltip.Provider>
              <div className="min-h-screen bg-background">
                <a href="#main-content" className="sr-only z-[100] rounded-md bg-primary px-4 py-3 font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-ring">Pular para o conteúdo</a>
                <AppNavigation />
                <AppHeader userName={userName} shell={shell} isAdmin={isAdmin} />
                <main id="main-content" tabIndex={-1} className="min-w-0 scroll-mt-20 pb-[calc(4rem+env(safe-area-inset-bottom))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring lg:ml-14 lg:pb-0">{children}</main>
                <OnboardingTour userName={userName} />
              </div>
            </Tooltip.Provider>
          </OnboardingTour.Provider>
        </AppointmentComposerProvider>
      </MessageComposerProvider>
    </FinanceEntryComposerProvider>
  );
}

export const AppShell = Object.assign(AppShellComponent, {
  Header: AppHeader,
  Navigation: AppNavigation,
});

export { AppHeader } from "./app-header";
export { AppNavigation } from "./app-navigation";
