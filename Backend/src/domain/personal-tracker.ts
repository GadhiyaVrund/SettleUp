export type PersonalKind = "EXPENSE" | "INCOME";

export function utcMonthBounds(value: string | Date) {
  const date = typeof value === "string" ? new Date(`${value}-01T00:00:00.000Z`) : value;
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  return { start, end: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1)) };
}

export function addOccurrence(date: Date, frequency: "WEEKLY" | "MONTHLY" | "YEARLY"): Date {
  const day = date.getUTCDate();
  if (frequency === "WEEKLY") return new Date(date.getTime() + 7 * 24 * 60 * 60 * 1000);
  const month = date.getUTCMonth() + (frequency === "MONTHLY" ? 1 : 12);
  const first = new Date(Date.UTC(date.getUTCFullYear(), month, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(day, lastDay));
  first.setUTCHours(date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds(), date.getUTCMilliseconds());
  return first;
}

export function cashFlowMinor(incomeMinor: bigint, expenseMinor: bigint): bigint {
  return incomeMinor - expenseMinor;
}

export function budgetStatus(spentMinor: bigint, limitMinor: bigint): "WITHIN" | "APPROACHING" | "EXHAUSTED" | "OVER" {
  if (spentMinor > limitMinor) return "OVER";
  if (spentMinor === limitMinor) return "EXHAUSTED";
  if (spentMinor * 100n >= limitMinor * 75n) return "APPROACHING";
  return "WITHIN";
}

export function toMinorString(value: bigint): string {
  return value.toString();
}
