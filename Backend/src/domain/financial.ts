export const MAX_MINOR_UNITS = Number.MAX_SAFE_INTEGER;

export type SplitMethod = "EQUAL" | "EXACT" | "PERCENTAGE" | "SHARES";

export interface SplitInput {
  userId: string;
  amountMinor?: number;
  percentageBasisPoints?: number;
  shares?: number;
}

export interface Allocation {
  userId: string;
  owedMinor: number;
  percentageBasisPoints: number | null;
  shareUnits: number | null;
}

export class FinancialInvariantError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = "FinancialInvariantError";
  }
}

const compareUserIds = (left: string, right: string) =>
  left < right ? -1 : left > right ? 1 : 0;

function requireSafePositiveInteger(value: number, field: string): void {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new FinancialInvariantError(
      `${field} must be a positive safe integer`,
      "INVALID_INTEGER",
    );
  }
}

function requireParticipants(splits: SplitInput[]): void {
  if (splits.length === 0) {
    throw new FinancialInvariantError(
      "At least one participant is required",
      "NO_PARTICIPANTS",
    );
  }
  const ids = splits.map((split) => split.userId);
  if (new Set(ids).size !== ids.length) {
    throw new FinancialInvariantError(
      "Each participant may appear only once",
      "DUPLICATE_PARTICIPANT",
    );
  }
}

function allocateWeighted(
  totalMinor: number,
  weighted: Array<{ userId: string; weight: number }>,
): Map<string, number> {
  for (const item of weighted) requireSafePositiveInteger(item.weight, "weight");
  const totalWeight = weighted.reduce((sum, item) => sum + item.weight, 0);
  requireSafePositiveInteger(totalWeight, "total weight");

  const total = BigInt(totalMinor);
  const denominator = BigInt(totalWeight);
  const rows = weighted.map((item) => {
    const numerator = total * BigInt(item.weight);
    return {
      userId: item.userId,
      value: Number(numerator / denominator),
      remainder: numerator % denominator,
    };
  });
  let unallocated = totalMinor - rows.reduce((sum, row) => sum + row.value, 0);
  const remainderOrder = [...rows].sort((left, right) => {
    if (left.remainder === right.remainder) {
      return compareUserIds(left.userId, right.userId);
    }
    return left.remainder > right.remainder ? -1 : 1;
  });
  for (let index = 0; index < unallocated; index += 1) {
    remainderOrder[index]!.value += 1;
  }
  unallocated = totalMinor - rows.reduce((sum, row) => sum + row.value, 0);
  if (unallocated !== 0) {
    throw new FinancialInvariantError(
      "The allocation did not conserve the expense total",
      "ALLOCATION_NOT_CONSERVED",
    );
  }
  return new Map(rows.map((row) => [row.userId, row.value]));
}

export function calculateAllocations(
  totalMinor: number,
  method: SplitMethod,
  splits: SplitInput[],
): Allocation[] {
  requireSafePositiveInteger(totalMinor, "totalMinor");
  requireParticipants(splits);

  if (method === "EXACT") {
    const allocations = splits.map((split) => {
      requireSafePositiveInteger(split.amountMinor ?? 0, "amountMinor");
      return {
        userId: split.userId,
        owedMinor: split.amountMinor!,
        percentageBasisPoints: null,
        shareUnits: null,
      };
    });
    const allocated = allocations.reduce(
      (sum, allocation) => sum + BigInt(allocation.owedMinor),
      0n,
    );
    if (allocated !== BigInt(totalMinor)) {
      throw new FinancialInvariantError(
        "Exact split amounts must equal the expense total",
        "EXACT_TOTAL_MISMATCH",
      );
    }
    return allocations;
  }

  const weighted = splits.map((split) => {
    if (method === "EQUAL") return { userId: split.userId, weight: 1 };
    if (method === "PERCENTAGE") {
      return {
        userId: split.userId,
        weight: split.percentageBasisPoints ?? 0,
      };
    }
    return { userId: split.userId, weight: split.shares ?? 0 };
  });

  if (method === "PERCENTAGE") {
    const basisPoints = weighted.reduce((sum, item) => sum + item.weight, 0);
    if (basisPoints !== 10_000) {
      throw new FinancialInvariantError(
        "Percentage splits must total exactly 100.00%",
        "PERCENTAGE_TOTAL_MISMATCH",
      );
    }
  }

  const amounts = allocateWeighted(totalMinor, weighted);
  return splits.map((split) => ({
    userId: split.userId,
    owedMinor: amounts.get(split.userId)!,
    percentageBasisPoints:
      method === "PERCENTAGE" ? split.percentageBasisPoints! : null,
    shareUnits: method === "SHARES" ? split.shares! : null,
  }));
}

export interface ExpenseForBalance {
  payerId: string;
  totalMinor: number | bigint;
  currency?: string;
  shares: Array<{ userId: string; owedMinor: number | bigint }>;
}

export interface MemberBalance {
  userId: string;
  paidMinor: bigint;
  owedMinor: bigint;
  netMinor: bigint;
}

export interface ConfirmedSettlementForBalance {
  senderId: string;
  receiverId: string;
  amountMinor: number | bigint;
  currency?: string;
}

export function deriveMemberBalances(
  memberIds: string[],
  expenses: ExpenseForBalance[],
  settlements: ConfirmedSettlementForBalance[] = [],
  expectedCurrency?: string,
): MemberBalance[] {
  if (new Set(memberIds).size !== memberIds.length) {
    throw new FinancialInvariantError(
      "Each group member may appear only once",
      "DUPLICATE_LEDGER_MEMBER",
    );
  }
  const balances = new Map(
    memberIds.map((userId) => [
      userId,
      { userId, paidMinor: 0n, owedMinor: 0n, netMinor: 0n },
    ]),
  );

  for (const expense of expenses) {
    if (expectedCurrency && expense.currency !== expectedCurrency) {
      throw new FinancialInvariantError(
        "Expense currency does not match its group currency",
        "EXPENSE_CURRENCY_MISMATCH",
      );
    }
    const expenseTotal = BigInt(expense.totalMinor);
    if (expenseTotal <= 0n) {
      throw new FinancialInvariantError(
        "Expense total must be positive",
        "INVALID_STORED_TOTAL",
      );
    }
    const payer = balances.get(expense.payerId);
    if (!payer) {
      throw new FinancialInvariantError(
        "Expense payer must be a group member",
        "PAYER_NOT_MEMBER",
      );
    }
    if (new Set(expense.shares.map((share) => share.userId)).size !== expense.shares.length) {
      throw new FinancialInvariantError(
        "An expense contains duplicate participant shares",
        "DUPLICATE_STORED_SHARE",
      );
    }
    const shareTotal = expense.shares.reduce((sum, share) => {
      const owedMinor = BigInt(share.owedMinor);
      if (owedMinor < 0n) {
        throw new FinancialInvariantError(
          "Stored share amount is invalid",
          "INVALID_STORED_SHARE",
        );
      }
      const member = balances.get(share.userId);
      if (!member) {
        throw new FinancialInvariantError(
          "Expense participant must be a group member",
          "PARTICIPANT_NOT_MEMBER",
        );
      }
      member.owedMinor += owedMinor;
      return sum + owedMinor;
    }, 0n);
    if (shareTotal !== expenseTotal) {
      throw new FinancialInvariantError(
        "Stored shares do not conserve the expense total",
        "STORED_TOTAL_MISMATCH",
      );
    }
    payer.paidMinor += expenseTotal;
  }

  const settlementAdjustments = new Map(
    memberIds.map((userId) => [userId, 0n]),
  );
  for (const settlement of settlements) {
    if (expectedCurrency && settlement.currency !== expectedCurrency) {
      throw new FinancialInvariantError(
        "Settlement currency does not match its group currency",
        "SETTLEMENT_CURRENCY_MISMATCH",
      );
    }
    const amount = BigInt(settlement.amountMinor);
    if (amount <= 0n) {
      throw new FinancialInvariantError(
        "Confirmed settlement amount must be positive",
        "INVALID_SETTLEMENT_AMOUNT",
      );
    }
    if (settlement.senderId === settlement.receiverId) {
      throw new FinancialInvariantError(
        "Confirmed settlement sender and receiver must differ",
        "INVALID_SETTLEMENT_PARTIES",
      );
    }
    if (!settlementAdjustments.has(settlement.senderId)) {
      throw new FinancialInvariantError(
        "Settlement sender must be a group member",
        "SETTLEMENT_SENDER_NOT_MEMBER",
      );
    }
    if (!settlementAdjustments.has(settlement.receiverId)) {
      throw new FinancialInvariantError(
        "Settlement receiver must be a group member",
        "SETTLEMENT_RECEIVER_NOT_MEMBER",
      );
    }
    settlementAdjustments.set(
      settlement.senderId,
      settlementAdjustments.get(settlement.senderId)! + amount,
    );
    settlementAdjustments.set(
      settlement.receiverId,
      settlementAdjustments.get(settlement.receiverId)! - amount,
    );
  }

  const result = [...balances.values()].map((balance) => ({
    ...balance,
    netMinor:
      balance.paidMinor -
      balance.owedMinor +
      settlementAdjustments.get(balance.userId)!,
  }));
  const netTotal = result.reduce((sum, balance) => sum + balance.netMinor, 0n);
  if (netTotal !== 0n) {
    throw new FinancialInvariantError(
      "Member balances must net to zero",
      "BALANCES_NOT_ZERO_SUM",
    );
  }
  return result;
}

export interface SuggestedTransfer {
  senderId: string;
  receiverId: string;
  amountMinor: bigint;
}

export function simplifyBalances(
  balances: Array<{ userId: string; netMinor: number | bigint }>,
): SuggestedTransfer[] {
  if (new Set(balances.map((balance) => balance.userId)).size !== balances.length) {
    throw new FinancialInvariantError("Each balance must belong to one member", "DUPLICATE_BALANCE_MEMBER");
  }
  const normalized = balances.map((balance) => ({
    userId: balance.userId,
    netMinor: BigInt(balance.netMinor),
  }));
  if (normalized.reduce((sum, balance) => sum + balance.netMinor, 0n) !== 0n) {
    throw new FinancialInvariantError("Member balances must net to zero", "BALANCES_NOT_ZERO_SUM");
  }
  const debtors = normalized
    .filter((balance) => balance.netMinor < 0n)
    .map((balance) => ({ userId: balance.userId, remaining: -balance.netMinor }))
    .sort((left, right) => compareUserIds(left.userId, right.userId));
  const creditors = normalized
    .filter((balance) => balance.netMinor > 0n)
    .map((balance) => ({ userId: balance.userId, remaining: balance.netMinor }))
    .sort((left, right) => compareUserIds(left.userId, right.userId));
  const suggestions: SuggestedTransfer[] = [];
  let debtorIndex = 0;
  let creditorIndex = 0;
  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const debtor = debtors[debtorIndex]!;
    const creditor = creditors[creditorIndex]!;
    const amount = debtor.remaining < creditor.remaining ? debtor.remaining : creditor.remaining;
    if (amount <= 0n || debtor.userId === creditor.userId) {
      throw new FinancialInvariantError("Simplification produced an invalid transfer", "INVALID_SUGGESTED_TRANSFER");
    }
    suggestions.push({ senderId: debtor.userId, receiverId: creditor.userId, amountMinor: amount });
    debtor.remaining -= amount;
    creditor.remaining -= amount;
    if (debtor.remaining === 0n) debtorIndex += 1;
    if (creditor.remaining === 0n) creditorIndex += 1;
  }
  const resolved = new Map(normalized.map((balance) => [balance.userId, balance.netMinor]));
  for (const suggestion of suggestions) {
    resolved.set(suggestion.senderId, resolved.get(suggestion.senderId)! + suggestion.amountMinor);
    resolved.set(suggestion.receiverId, resolved.get(suggestion.receiverId)! - suggestion.amountMinor);
  }
  if ([...resolved.values()].some((value) => value !== 0n)) {
    throw new FinancialInvariantError("Suggested transfers do not resolve the ledger", "SIMPLIFICATION_NOT_CONSERVED");
  }
  return suggestions;
}

export function obligationPosition(userId: string, suggestions: SuggestedTransfer[]) {
  return suggestions.reduce(
    (position, suggestion) => {
      if (suggestion.senderId === userId) position.payableMinor += suggestion.amountMinor;
      if (suggestion.receiverId === userId) position.receivableMinor += suggestion.amountMinor;
      return position;
    },
    { payableMinor: 0n, receivableMinor: 0n },
  );
}
