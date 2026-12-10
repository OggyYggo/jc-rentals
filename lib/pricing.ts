export type RateTier = { minDays: number; dailyRate: number };

export function dailyRateFor(baseRate: number, tiers: RateTier[], days: number): { rate: number; tier: RateTier | null } {
  const tier = [...tiers]
    .filter((candidate) => candidate.minDays <= days)
    .sort((a, b) => b.minDays - a.minDays)[0] ?? null;
  return { rate: tier?.dailyRate ?? baseRate, tier };
}

export function discountPercent(baseRate: number, rate: number): number {
  if (baseRate <= 0 || rate >= baseRate) return 0;
  return Math.round(((baseRate - rate) / baseRate) * 100);
}

function sqlRound(value: number, scale = 2) {
  const factor = 10 ** scale;
  return Math.floor((value + Number.EPSILON) * factor + 0.5) / factor;
}

export function adjustmentQuote(args: {
  currentDailyRate: number;
  listDailyRate: number;
  newDailyRate: number;
  days: number;
  commissionRate: number;
  depositFraction: number;
  feeMode?: "commission" | "credits";
}): {
  valid: boolean;
  error?: "NOT_LOWER" | "TOO_LOW" | "NOT_WHOLE_PESO";
  newTotal: number;
  saves: number;
  commission: number;
  ownerEarnings: number;
  amountDueNow: number;
  balanceAtPickup: number;
} {
  const { currentDailyRate, listDailyRate, newDailyRate, days, commissionRate, depositFraction, feeMode = "commission" } = args;
  let error: "NOT_LOWER" | "TOO_LOW" | "NOT_WHOLE_PESO" | undefined;
  if (!Number.isFinite(newDailyRate) || !Number.isInteger(newDailyRate)) error = "NOT_WHOLE_PESO";
  else if (newDailyRate >= currentDailyRate) error = "NOT_LOWER";
  else if (newDailyRate <= 0 || newDailyRate < listDailyRate * 0.5) error = "TOO_LOW";

  const newTotal = sqlRound(newDailyRate * days);
  const oldTotal = sqlRound(currentDailyRate * days);
  const commission = sqlRound(newTotal * commissionRate);
  const amountDueNow = sqlRound(newTotal * depositFraction);
  return {
    valid: !error,
    ...(error ? { error } : {}),
    newTotal,
    saves: sqlRound(oldTotal - newTotal),
    commission,
    ownerEarnings: feeMode === "credits" ? newTotal : sqlRound(newTotal - commission),
    amountDueNow,
    balanceAtPickup: sqlRound(newTotal - amountDueNow),
  };
}
