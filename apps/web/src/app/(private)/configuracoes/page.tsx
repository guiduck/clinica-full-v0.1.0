import { requireUser } from "@/lib/auth/require-user";
import { SettingsPage } from "@/components/settings/settings-page";
import { getGoogleCalendarConnectionStatus } from "@/services/integrations/google-calendar";
import { prisma } from "@/lib/prisma";
import { googleRedirectUri } from "@/services/auth/google-oauth";
import { GOOGLE_CALENDAR_CALLBACK_PATH } from "@/services/integrations/google-calendar";
import { isDocumentStorageConfigured } from "@/services/storage/r2-storage";
import { getWhatsAppConfig, isWhatsAppSandbox } from "@/services/notifications/whatsapp-config";
export default async function ConfiguracoesPage() {
  const user = await requireUser();
  const [googleCalendar, professional, watermark, assistant] = await Promise.all([
    getGoogleCalendarConnectionStatus(user.id),
    prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { cpf: true, specialty: true, council: true } }),
    prisma.userWatermark.findUnique({ where: { userId: user.id }, select: { updatedAt: true } }),
    prisma.whatsAppAssistant.findUnique({ where: { userId: user.id }, include: { jobs: { select: { id: true, status: true, direction: true, createdAt: true, resultId: true }, orderBy: { createdAt: "desc" }, take: 20 } } }),
  ]);
  return <SettingsPage
    userName={user.name}
    userEmail={user.email}
    professional={professional}
    watermark={watermark ? { updatedAt: watermark.updatedAt.toISOString() } : null}
    storageReady={isDocumentStorageConfigured()}
    assistant={{ enabled: assistant?.enabled ?? false, phone: assistant?.phone ?? null, verified: Boolean(assistant?.verifiedAt), twilioReady: Boolean(getWhatsAppConfig()) && (process.env.NODE_ENV !== "production" || !isWhatsAppSandbox()), aiReady: Boolean(process.env.OPENAI_API_KEY?.trim()), jobs: assistant?.jobs.map((job) => ({ ...job, createdAt: job.createdAt.toISOString() })) ?? [] }}
    googleCalendar={googleCalendar}
    googleCalendarCallbackUri={googleRedirectUri(GOOGLE_CALENDAR_CALLBACK_PATH)}
  />;
}
