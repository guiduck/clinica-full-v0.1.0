-- AlterTable
ALTER TABLE "Patient" ADD COLUMN     "encryptedProfileNotes" TEXT;

-- AlterTable
ALTER TABLE "ClinicalEvolution" ALTER COLUMN "mood" DROP NOT NULL;

-- CreateTable
CREATE TABLE "ClinicalEvolutionVersion" (
    "id" TEXT NOT NULL,
    "evolutionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "mood" INTEGER,
    "encryptedPayload" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClinicalEvolutionVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalTranscript" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "sourceRef" TEXT,
    "contentHash" TEXT NOT NULL,
    "encryptedText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "ClinicalTranscript_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalAiConsent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "transcriptAllowed" BOOLEAN NOT NULL DEFAULT false,
    "aiAllowed" BOOLEAN NOT NULL DEFAULT false,
    "version" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClinicalAiConsent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalAudioJob" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "consentUpdatedAt" TIMESTAMP(3),
    "storageKey" TEXT,
    "contentType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "audioSeconds" DOUBLE PRECISION,
    "encryptedResult" TEXT,
    "errorCode" TEXT,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClinicalAudioJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClinicalSummary" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "appointmentId" TEXT,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "consentUpdatedAt" TIMESTAMP(3),
    "periodDays" INTEGER,
    "sourceSnapshot" JSONB NOT NULL,
    "sourceHash" TEXT NOT NULL,
    "encryptedInput" TEXT,
    "encryptedDraft" TEXT,
    "encryptedReviewed" TEXT,
    "errorCode" TEXT,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClinicalSummary_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ClinicalEvolutionVersion_userId_createdAt_idx" ON "ClinicalEvolutionVersion"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalEvolutionVersion_evolutionId_version_key" ON "ClinicalEvolutionVersion"("evolutionId", "version");

-- CreateIndex
CREATE INDEX "ClinicalTranscript_userId_patientId_createdAt_idx" ON "ClinicalTranscript"("userId", "patientId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalTranscript_appointmentId_version_key" ON "ClinicalTranscript"("appointmentId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalAiConsent_patientId_key" ON "ClinicalAiConsent"("patientId");

-- CreateIndex
CREATE INDEX "ClinicalAiConsent_userId_idx" ON "ClinicalAiConsent"("userId");

-- CreateIndex
CREATE INDEX "ClinicalAudioJob_status_createdAt_idx" ON "ClinicalAudioJob"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ClinicalAudioJob_userId_patientId_createdAt_idx" ON "ClinicalAudioJob"("userId", "patientId", "createdAt");

-- CreateIndex
CREATE INDEX "ClinicalSummary_userId_patientId_kind_createdAt_idx" ON "ClinicalSummary"("userId", "patientId", "kind", "createdAt");

-- CreateIndex
CREATE INDEX "ClinicalSummary_status_createdAt_idx" ON "ClinicalSummary"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "ClinicalEvolutionVersion" ADD CONSTRAINT "ClinicalEvolutionVersion_evolutionId_fkey" FOREIGN KEY ("evolutionId") REFERENCES "ClinicalEvolution"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalTranscript" ADD CONSTRAINT "ClinicalTranscript_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalTranscript" ADD CONSTRAINT "ClinicalTranscript_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalTranscript" ADD CONSTRAINT "ClinicalTranscript_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalAiConsent" ADD CONSTRAINT "ClinicalAiConsent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalAiConsent" ADD CONSTRAINT "ClinicalAiConsent_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalAudioJob" ADD CONSTRAINT "ClinicalAudioJob_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalAudioJob" ADD CONSTRAINT "ClinicalAudioJob_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalAudioJob" ADD CONSTRAINT "ClinicalAudioJob_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalSummary" ADD CONSTRAINT "ClinicalSummary_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalSummary" ADD CONSTRAINT "ClinicalSummary_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClinicalSummary" ADD CONSTRAINT "ClinicalSummary_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
