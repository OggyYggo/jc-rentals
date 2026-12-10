import assert from "node:assert/strict";
import test from "node:test";
import { adjustmentQuote, dailyRateFor, discountPercent } from "../lib/pricing.ts";

const baseRate = 1400;
const tiers = [{ minDays: 3, dailyRate: 1300 }, { minDays: 7, dailyRate: 1200 }];

test("stay-longer rate selection uses the longest qualifying tier", () => {
  assert.deepEqual(dailyRateFor(baseRate, tiers, 1), { rate: 1400, tier: null });
  assert.deepEqual(dailyRateFor(baseRate, tiers, 2), { rate: 1400, tier: null });
  assert.deepEqual(dailyRateFor(baseRate, tiers, 3), { rate: 1300, tier: tiers[0] });
  assert.deepEqual(dailyRateFor(baseRate, tiers, 6), { rate: 1300, tier: tiers[0] });
  assert.deepEqual(dailyRateFor(baseRate, tiers, 7), { rate: 1200, tier: tiers[1] });
  assert.deepEqual(dailyRateFor(baseRate, tiers, 30), { rate: 1200, tier: tiers[1] });
  assert.equal(discountPercent(baseRate, 1300), 7);
});

test("adjustment quote mirrors the SQL amount calculations", () => {
  assert.deepEqual(adjustmentQuote({
    currentDailyRate: 1400, listDailyRate: 1400, newDailyRate: 1250,
    days: 3, commissionRate: 0.05, depositFraction: 0.3,
  }), {
    valid: true, newTotal: 3750, saves: 450, commission: 187.5,
    ownerEarnings: 3562.5, amountDueNow: 1125, balanceAtPickup: 2625,
  });
});

test("adjustment validation enforces lower, floor and whole-peso rules", () => {
  const args = { currentDailyRate: 1400, listDailyRate: 1400, newDailyRate: 1400, days: 3, commissionRate: 0.05, depositFraction: 0.3 };
  assert.equal(adjustmentQuote(args).error, "NOT_LOWER");
  assert.equal(adjustmentQuote({ ...args, newDailyRate: 600 }).error, "TOO_LOW");
  assert.equal(adjustmentQuote({ ...args, newDailyRate: 1200.5 }).error, "NOT_WHOLE_PESO");
  assert.equal(adjustmentQuote({ ...args, currentDailyRate: 1200, newDailyRate: 1100, feeMode: "credits" }).ownerEarnings, 3300);
});
