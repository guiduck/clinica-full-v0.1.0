ALTER TABLE "User" ADD COLUMN "emailOwnershipVerifiedAt" TIMESTAMP(3);

-- Existing Google links were created only after a verified provider profile.
-- Never infer ownership from registration with email verification disabled.
UPDATE "User" AS u
SET "emailOwnershipVerifiedAt" = u."emailVerifiedAt"
WHERE u."emailVerifiedAt" IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM "OAuthAccount" AS a
    WHERE a."userId" = u.id AND a.provider = 'google'
      AND lower(a.email) = lower(u.email)
  );
