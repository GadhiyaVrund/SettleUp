ALTER TABLE "AuthSession"
ADD COLUMN "familyId" TEXT,
ADD COLUMN "revokedAt" TIMESTAMP(3),
ADD COLUMN "replacedByTokenHash" TEXT;

-- Existing opaque bearer sessions cannot safely become JWT refresh sessions.
-- Mark each as its own revoked family so users sign in again after deployment.
UPDATE "AuthSession"
SET "familyId" = "id", "revokedAt" = CURRENT_TIMESTAMP;

ALTER TABLE "AuthSession"
ALTER COLUMN "familyId" SET NOT NULL;

CREATE INDEX "AuthSession_familyId_idx" ON "AuthSession"("familyId");
