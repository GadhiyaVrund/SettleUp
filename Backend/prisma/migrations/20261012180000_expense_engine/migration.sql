ALTER TABLE "GroupExpense"
ADD COLUMN "category" TEXT NOT NULL DEFAULT 'general',
ADD COLUMN "notes" TEXT,
ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "createRequestId" TEXT;

CREATE TABLE "GroupExpenseRevision" (
  "id" TEXT NOT NULL,
  "expenseId" TEXT NOT NULL,
  "changedById" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "snapshot" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GroupExpenseRevision_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GroupExpense_createdById_createRequestId_key"
ON "GroupExpense"("createdById", "createRequestId");
CREATE INDEX "GroupExpense_groupId_category_expenseDate_idx"
ON "GroupExpense"("groupId", "category", "expenseDate");
CREATE UNIQUE INDEX "GroupExpenseRevision_expenseId_version_key"
ON "GroupExpenseRevision"("expenseId", "version");
CREATE INDEX "GroupExpenseRevision_expenseId_createdAt_idx"
ON "GroupExpenseRevision"("expenseId", "createdAt");
CREATE INDEX "GroupExpenseRevision_changedById_idx"
ON "GroupExpenseRevision"("changedById");

ALTER TABLE "GroupExpenseRevision"
ADD CONSTRAINT "GroupExpenseRevision_expenseId_fkey"
FOREIGN KEY ("expenseId") REFERENCES "GroupExpense"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "GroupExpenseRevision"
ADD CONSTRAINT "GroupExpenseRevision_changedById_fkey"
FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
