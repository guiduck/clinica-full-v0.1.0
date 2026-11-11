ALTER TABLE "PatientDocument" ADD COLUMN "rootId" TEXT,
 ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
 ADD COLUMN "encryptedSource" TEXT,
 ADD COLUMN "sha256" TEXT,
 ADD COLUMN "archivedAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "PatientDocument_rootId_version_key" ON "PatientDocument"("rootId", "version");
CREATE TABLE "DocumentSignatureRequest" (
 "id" TEXT PRIMARY KEY, "documentId" TEXT NOT NULL UNIQUE, "tokenHash" TEXT NOT NULL UNIQUE,
 "signerName" TEXT NOT NULL, "signerEmail" TEXT NOT NULL, "expiresAt" TIMESTAMP(3) NOT NULL,
 "revokedAt" TIMESTAMP(3), "codeHash" TEXT, "codeExpiresAt" TIMESTAMP(3),
 "codeAttempts" INTEGER NOT NULL DEFAULT 0, "codeSentAt" TIMESTAMP(3), "codeSendCount" INTEGER NOT NULL DEFAULT 0,
 "verificationHash" TEXT, "verifiedAt" TIMESTAMP(3), "signedAt" TIMESTAMP(3),
 "signedStorageKey" TEXT UNIQUE, "signedSha256" TEXT, "encryptedEvidence" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY ("documentId") REFERENCES "PatientDocument"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE TABLE "DocumentEvent" (
 "id" TEXT PRIMARY KEY, "documentId" TEXT NOT NULL, "kind" TEXT NOT NULL, "actorId" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY ("documentId") REFERENCES "PatientDocument"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "DocumentEvent_documentId_createdAt_idx" ON "DocumentEvent"("documentId", "createdAt");
CREATE TABLE "LegalAcceptance" (
 "id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL, "version" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "LegalAcceptance_userId_version_key" ON "LegalAcceptance"("userId", "version");
CREATE TABLE "WhatsAppAssistant" (
 "id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL UNIQUE, "phone" TEXT UNIQUE, "pendingPhone" TEXT,
 "pairingHash" TEXT UNIQUE, "pairingExpiresAt" TIMESTAMP(3), "enabled" BOOLEAN NOT NULL DEFAULT false,
 "verifiedAt" TIMESTAMP(3), "consentVersion" TEXT, "encryptedState" TEXT, "stateExpiresAt" TIMESTAMP(3),
 "lastInboundAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "AssistantJob" (
 "id" TEXT PRIMARY KEY, "assistantId" TEXT NOT NULL, "dedupeKey" TEXT NOT NULL UNIQUE,
 "direction" TEXT NOT NULL, "encryptedPayload" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'pending',
 "attempts" INTEGER NOT NULL DEFAULT 0, "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "lockedAt" TIMESTAMP(3), "providerMessageId" TEXT, "resultId" TEXT, "lastError" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 FOREIGN KEY ("assistantId") REFERENCES "WhatsAppAssistant"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "AssistantJob_status_availableAt_idx" ON "AssistantJob"("status", "availableAt");
CREATE INDEX "AssistantJob_assistantId_createdAt_idx" ON "AssistantJob"("assistantId", "createdAt");
