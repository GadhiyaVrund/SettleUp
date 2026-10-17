-- Additive personal-finance tables. No existing group/settlement table is changed.
CREATE TYPE "PersonalTransactionKind" AS ENUM ('EXPENSE', 'INCOME');
CREATE TYPE "PersonalBudgetPeriod" AS ENUM ('MONTHLY', 'WEEKLY', 'YEARLY');
CREATE TYPE "PersonalRecurringFrequency" AS ENUM ('WEEKLY', 'MONTHLY', 'YEARLY');
CREATE TYPE "PersonalRecurringStatus" AS ENUM ('ACTIVE', 'PAUSED');

CREATE TABLE "PersonalCategory" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "kind" "PersonalTransactionKind" NOT NULL,
  "icon" TEXT NOT NULL DEFAULT 'category',
  "color" TEXT NOT NULL DEFAULT '#4255D4',
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "archivedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PersonalCategory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PersonalTransaction" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "categoryId" TEXT,
  "recurringRuleId" TEXT,
  "occurrenceDate" TIMESTAMP(3),
  "kind" "PersonalTransactionKind" NOT NULL,
  "amountMinor" BIGINT NOT NULL,
  "currency" VARCHAR(3) NOT NULL,
  "title" TEXT NOT NULL,
  "merchant" TEXT,
  "paymentMethod" TEXT,
  "notes" TEXT,
  "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "occurredAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PersonalTransaction_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PersonalTransaction_amountMinor_check" CHECK ("amountMinor" > 0)
);

CREATE TABLE "PersonalBudget" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "categoryId" TEXT,
  "currency" VARCHAR(3) NOT NULL,
  "amountMinor" BIGINT NOT NULL,
  "period" "PersonalBudgetPeriod" NOT NULL DEFAULT 'MONTHLY',
  "startDate" TIMESTAMP(3) NOT NULL,
  "endDate" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PersonalBudget_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PersonalBudget_amountMinor_check" CHECK ("amountMinor" > 0),
  CONSTRAINT "PersonalBudget_range_check" CHECK ("endDate" IS NULL OR "endDate" > "startDate")
);

CREATE TABLE "PersonalRecurringRule" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "categoryId" TEXT,
  "title" TEXT NOT NULL,
  "amountMinor" BIGINT NOT NULL,
  "currency" VARCHAR(3) NOT NULL,
  "kind" "PersonalTransactionKind" NOT NULL,
  "frequency" "PersonalRecurringFrequency" NOT NULL,
  "startDate" TIMESTAMP(3) NOT NULL,
  "endDate" TIMESTAMP(3),
  "nextOccurrence" TIMESTAMP(3) NOT NULL,
  "status" "PersonalRecurringStatus" NOT NULL DEFAULT 'ACTIVE',
  "merchant" TEXT,
  "paymentMethod" TEXT,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PersonalRecurringRule_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PersonalRecurringRule_amountMinor_check" CHECK ("amountMinor" > 0),
  CONSTRAINT "PersonalRecurringRule_range_check" CHECK ("endDate" IS NULL OR "endDate" >= "startDate")
);

CREATE TABLE "PersonalSavingsGoal" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "targetAmountMinor" BIGINT NOT NULL,
  "currency" VARCHAR(3) NOT NULL,
  "targetDate" TIMESTAMP(3),
  "archivedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PersonalSavingsGoal_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PersonalSavingsGoal_targetAmountMinor_check" CHECK ("targetAmountMinor" > 0)
);

CREATE TABLE "PersonalGoalContribution" (
  "id" TEXT NOT NULL,
  "goalId" TEXT NOT NULL,
  "amountMinor" BIGINT NOT NULL,
  "contributionDate" TIMESTAMP(3) NOT NULL,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PersonalGoalContribution_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PersonalGoalContribution_amountMinor_check" CHECK ("amountMinor" > 0)
);

CREATE TABLE "PersonalTrackerSetting" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "preferredCurrency" VARCHAR(3) NOT NULL DEFAULT 'INR',
  "defaultTransactionKind" "PersonalTransactionKind" NOT NULL DEFAULT 'EXPENSE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PersonalTrackerSetting_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PersonalCategory_userId_kind_name_key" ON "PersonalCategory"("userId", "kind", "name");
CREATE INDEX "PersonalCategory_userId_kind_archivedAt_idx" ON "PersonalCategory"("userId", "kind", "archivedAt");
CREATE UNIQUE INDEX "PersonalTransaction_recurringRuleId_occurrenceDate_key" ON "PersonalTransaction"("recurringRuleId", "occurrenceDate");
CREATE INDEX "PersonalTransaction_userId_occurredAt_idx" ON "PersonalTransaction"("userId", "occurredAt");
CREATE INDEX "PersonalTransaction_userId_kind_occurredAt_idx" ON "PersonalTransaction"("userId", "kind", "occurredAt");
CREATE INDEX "PersonalTransaction_userId_currency_occurredAt_idx" ON "PersonalTransaction"("userId", "currency", "occurredAt");
CREATE INDEX "PersonalTransaction_userId_categoryId_occurredAt_idx" ON "PersonalTransaction"("userId", "categoryId", "occurredAt");
CREATE INDEX "PersonalBudget_userId_currency_startDate_endDate_idx" ON "PersonalBudget"("userId", "currency", "startDate", "endDate");
CREATE INDEX "PersonalBudget_userId_categoryId_startDate_idx" ON "PersonalBudget"("userId", "categoryId", "startDate");
CREATE INDEX "PersonalRecurringRule_userId_status_nextOccurrence_idx" ON "PersonalRecurringRule"("userId", "status", "nextOccurrence");
CREATE INDEX "PersonalSavingsGoal_userId_archivedAt_targetDate_idx" ON "PersonalSavingsGoal"("userId", "archivedAt", "targetDate");
CREATE INDEX "PersonalGoalContribution_goalId_contributionDate_idx" ON "PersonalGoalContribution"("goalId", "contributionDate");
CREATE UNIQUE INDEX "PersonalTrackerSetting_userId_key" ON "PersonalTrackerSetting"("userId");

ALTER TABLE "PersonalCategory" ADD CONSTRAINT "PersonalCategory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PersonalTransaction" ADD CONSTRAINT "PersonalTransaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PersonalTransaction" ADD CONSTRAINT "PersonalTransaction_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "PersonalCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PersonalTransaction" ADD CONSTRAINT "PersonalTransaction_recurringRuleId_fkey" FOREIGN KEY ("recurringRuleId") REFERENCES "PersonalRecurringRule"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PersonalBudget" ADD CONSTRAINT "PersonalBudget_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PersonalBudget" ADD CONSTRAINT "PersonalBudget_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "PersonalCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PersonalRecurringRule" ADD CONSTRAINT "PersonalRecurringRule_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PersonalRecurringRule" ADD CONSTRAINT "PersonalRecurringRule_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "PersonalCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PersonalSavingsGoal" ADD CONSTRAINT "PersonalSavingsGoal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PersonalGoalContribution" ADD CONSTRAINT "PersonalGoalContribution_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "PersonalSavingsGoal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PersonalTrackerSetting" ADD CONSTRAINT "PersonalTrackerSetting_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
