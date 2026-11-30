import assert from "node:assert/strict";
import test from "node:test";
import { ownerDefaultSafetyDeposit, validSafetyDepositDefault } from "../lib/owner-safety-deposits.ts";
import { downPaymentQuote } from "../lib/payment-format.ts";
import { receiptSafetyDeposit } from "../lib/payment-receipt.ts";

test("vehicle defaults follow the owner's choice and vehicle type", () => {
  const none = { safety_deposit_mode: "none", safety_deposit_car: null, safety_deposit_motorcycle: null };
  const required = { safety_deposit_mode: "required", safety_deposit_car: 2000, safety_deposit_motorcycle: 1000 };
  assert.equal(ownerDefaultSafetyDeposit(none, "car"), 0);
  assert.equal(ownerDefaultSafetyDeposit(none, "motorcycle"), 0);
  assert.equal(ownerDefaultSafetyDeposit(required, "car"), 2000);
  assert.equal(ownerDefaultSafetyDeposit(required, "motorcycle"), 1000);
  for (const invalid of [99, 100001, 100.01, 0, NaN, Infinity]) assert.equal(validSafetyDepositDefault(invalid), false);
  for (const valid of [100, 100000]) assert.equal(validSafetyDepositDefault(valid), true);
});

test("the example shares the listing's down payment calculation", () => {
  assert.deepEqual(downPaymentQuote(3000, 0.35), { dueNow: 1050, balanceAtPickup: 1950, percent: 35 });
  assert.deepEqual(downPaymentQuote(3000, 1), { dueNow: 3000, balanceAtPickup: 0, percent: 100 });
  assert.equal(downPaymentQuote(1999.99, 0.333).dueNow, 666);
});

test("receipts show the stored amount for positive self-drive deposits only", () => {
  assert.equal(receiptSafetyDeposit({ mode: "self_drive", safety_deposit: 755.25 }), 755.25);
  assert.equal(receiptSafetyDeposit({ mode: "self_drive", safety_deposit: 0 }), null);
  assert.equal(receiptSafetyDeposit({ mode: "self_drive", safety_deposit: null }), null);
  assert.equal(receiptSafetyDeposit({ mode: "with_driver", safety_deposit: 1000 }), null);
});
