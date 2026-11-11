ALTER TABLE "ScheduledMessage"
ADD COLUMN "templateKey" TEXT,
ADD COLUMN "providerTemplateId" TEXT,
ADD COLUMN "templateVariables" JSONB;
