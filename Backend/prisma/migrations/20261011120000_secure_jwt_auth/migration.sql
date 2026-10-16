-- AlterTable for local authentication
ALTER TABLE "User"
  ADD COLUMN "name" TEXT,
  ADD COLUMN "passwordHash" TEXT;

-- CreateTable for secure refresh-token sessions
CREATE TABLE "RefreshToken" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),
    "replacedByHash" TEXT,

    CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("id")
);

-- Add unique index for the stored hash and other useful queries
CREATE UNIQUE INDEX "RefreshToken_tokenHash_key"
    ON "RefreshToken"("tokenHash");

CREATE INDEX "RefreshToken_userId_revokedAt_idx"
    ON "RefreshToken"("userId", "revokedAt");

CREATE INDEX "RefreshToken_familyId_idx"
    ON "RefreshToken"("familyId");

CREATE INDEX "RefreshToken_expiresAt_idx"
    ON "RefreshToken"("expiresAt");

-- Preserve existing user rows and relationships while removing the old Clerk column once the app no longer depends on it.
DROP INDEX IF EXISTS "User_clerkId_key";
ALTER TABLE "User" DROP COLUMN "clerkId";

-- Add relational constraints
ALTER TABLE "RefreshToken"
    ADD CONSTRAINT "RefreshToken_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
