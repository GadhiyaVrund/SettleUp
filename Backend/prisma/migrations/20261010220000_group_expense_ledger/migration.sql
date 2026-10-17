CREATE TYPE "ExpenseSplitMethod" AS ENUM ('EQUAL', 'EXACT', 'PERCENTAGE', 'SHARES');

ALTER TABLE "Group"
ADD COLUMN "icon" TEXT NOT NULL DEFAULT 'group',
ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'INR',
ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE TABLE "GroupExpense" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "payerId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "totalMinor" BIGINT NOT NULL,
    "currency" TEXT NOT NULL,
    "splitMethod" "ExpenseSplitMethod" NOT NULL,
    "expenseDate" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GroupExpense_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "GroupExpense_totalMinor_positive" CHECK ("totalMinor" > 0 AND "totalMinor" <= 9007199254740991),
    CONSTRAINT "GroupExpense_currency_format" CHECK ("currency" ~ '^[A-Z]{3}$')
);

CREATE TABLE "ExpenseShare" (
    "id" TEXT NOT NULL,
    "expenseId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "owedMinor" BIGINT NOT NULL,
    "percentageBasisPoints" INTEGER,
    "shareUnits" INTEGER,

    CONSTRAINT "ExpenseShare_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ExpenseShare_owedMinor_nonnegative" CHECK ("owedMinor" >= 0),
    CONSTRAINT "ExpenseShare_percentage_range" CHECK ("percentageBasisPoints" IS NULL OR ("percentageBasisPoints" > 0 AND "percentageBasisPoints" <= 10000)),
    CONSTRAINT "ExpenseShare_units_positive" CHECK ("shareUnits" IS NULL OR "shareUnits" > 0)
);

CREATE INDEX "GroupExpense_groupId_expenseDate_idx" ON "GroupExpense"("groupId", "expenseDate");
CREATE INDEX "GroupExpense_payerId_idx" ON "GroupExpense"("payerId");
CREATE INDEX "GroupExpense_createdById_idx" ON "GroupExpense"("createdById");
CREATE INDEX "ExpenseShare_userId_idx" ON "ExpenseShare"("userId");
CREATE UNIQUE INDEX "ExpenseShare_expenseId_userId_key" ON "ExpenseShare"("expenseId", "userId");

ALTER TABLE "GroupExpense" ADD CONSTRAINT "GroupExpense_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GroupExpense" ADD CONSTRAINT "GroupExpense_payerId_fkey" FOREIGN KEY ("payerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "GroupExpense" ADD CONSTRAINT "GroupExpense_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ExpenseShare" ADD CONSTRAINT "ExpenseShare_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "GroupExpense"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExpenseShare" ADD CONSTRAINT "ExpenseShare_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
