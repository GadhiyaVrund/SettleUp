-- Preserve group history while adding lifecycle and invitation management.
CREATE TYPE "InvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED', 'EXPIRED');

ALTER TABLE "Group"
ADD COLUMN "description" TEXT,
ADD COLUMN "archivedAt" TIMESTAMP(3);

CREATE TABLE "GroupInvitation" (
  "id" TEXT NOT NULL,
  "groupId" TEXT NOT NULL,
  "inviterId" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "status" "InvitationStatus" NOT NULL DEFAULT 'PENDING',
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GroupInvitation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GroupInvitation_tokenHash_key" ON "GroupInvitation"("tokenHash");
CREATE INDEX "GroupInvitation_groupId_status_idx" ON "GroupInvitation"("groupId", "status");
CREATE INDEX "GroupInvitation_email_status_idx" ON "GroupInvitation"("email", "status");
CREATE UNIQUE INDEX "GroupInvitation_one_pending_email_per_group"
ON "GroupInvitation"("groupId", "email") WHERE "status" = 'PENDING';

ALTER TABLE "GroupInvitation"
ADD CONSTRAINT "GroupInvitation_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "GroupInvitation"
ADD CONSTRAINT "GroupInvitation_inviterId_fkey" FOREIGN KEY ("inviterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
