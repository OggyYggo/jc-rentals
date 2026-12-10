import assert from "node:assert/strict";
import test from "node:test";
import { ownerHomeState } from "../lib/owner-home-state.ts";

test("an empty fleet takes precedence over a listing issue", () => {
  assert.equal(ownerHomeState(0, 0, { kind: "qr" }), "no_vehicles");
  assert.equal(ownerHomeState(0, 1, null), "no_vehicles");
});

test("a hidden vehicle without bookings shows its listing issue", () => {
  assert.equal(ownerHomeState(1, 0, { kind: "credits", available: 0, minimum: 500 }), "hidden");
});

test("a live vehicle without bookings shows first-booking advice", () => {
  assert.equal(ownerHomeState(1, 0, null), "live_empty");
});

test("a booking restores the normal dashboard, including for a hidden vehicle", () => {
  assert.equal(ownerHomeState(1, 1, null), "normal");
  assert.equal(ownerHomeState(1, 1, { kind: "qr" }), "normal");
});
