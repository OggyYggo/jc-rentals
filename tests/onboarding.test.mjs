import assert from "node:assert/strict";
import test from "node:test";
import { vehicleChecklistState, hasStartingCredits, qrChecklistState, vehicleSetupIssues } from "../lib/onboarding/checklist.ts";
import { ownerListingIssue } from "../lib/onboarding/listing.ts";
import { readStorage, writeStorage } from "../lib/onboarding/storage.ts";

test("uses active verified payment options and supports legacy QR records", () => {
  const pending = { qr_path: "test", verified: false, rejection_reason: null };
  assert.equal(qrChecklistState([], { payment_qr_path: null, payment_qr_verified: false }), "todo");
  assert.equal(qrChecklistState([pending], null), "review");
  assert.equal(qrChecklistState([{ ...pending, rejection_reason: "Rejected" }], null), "todo");
  assert.equal(qrChecklistState([pending, { ...pending, verified: true }], null), "done");
  assert.equal(qrChecklistState([], { payment_qr_path: "legacy", payment_qr_verified: true }), "done");
  assert.equal(qrChecklistState([], null), null);
  assert.equal(qrChecklistState([{ ...pending, is_active: false, verified: true }],
    { payment_qr_path: "legacy", payment_qr_verified: true }), "todo");
});

test("a saved vehicle completes the add step and listing readiness still requires visibility, photos and a rate", () => {
  const car = { is_active: true, car_photos: [1, 2], car_rates: [{ daily_rate: 1000 }] };
  assert.deepEqual(vehicleChecklistState([]), { added: false, ready: false });
  assert.deepEqual(vehicleChecklistState([car]), { added: true, ready: false });
  car.car_photos.push(3);
  assert.deepEqual(vehicleChecklistState([car]), { added: true, ready: true });
  assert.deepEqual(vehicleChecklistState([{ ...car, car_rates: [] }]), { added: true, ready: false });
  assert.deepEqual(vehicleChecklistState([{ ...car, is_active: false }]), { added: true, ready: false });
});

test("starting credits track the configured minimum and invoice owners skip top-up", () => {
  assert.equal(hasStartingCredits(false, 499, 500), false);
  assert.equal(hasStartingCredits(false, 500, 500), true);
  assert.equal(hasStartingCredits(false, 500, 600), false);
  assert.equal(hasStartingCredits(false, null, 500), null);
  assert.equal(hasStartingCredits(true, null, null), true);
});

test("onboarding works when browser storage access throws", () => {
  globalThis.window = {
    get localStorage() { throw new Error("blocked"); },
    get sessionStorage() { throw new Error("blocked"); },
  };
  try {
    for (const session of [false, true]) {
      assert.equal(readStorage("tip", session), null);
      assert.equal(writeStorage("tip", "1", session), false);
    }
  } finally {
    delete globalThis.window;
  }
});

test("setup reports the exact gaps for one vehicle instead of combining facts across vehicles", () => {
  const ready = { id: "one", is_active: true, car_photos: [1, 2, 3], car_rates: [{ daily_rate: 1450 }] };
  assert.deepEqual(vehicleSetupIssues([]), [{ kind: "addVehicle" }]);
  assert.deepEqual(vehicleSetupIssues([{ ...ready, car_photos: [1, 2], car_rates: [] }]), [
    { kind: "photos", count: 2, vehicleId: "one" },
    { kind: "rate", vehicleId: "one" },
  ]);
  assert.deepEqual(vehicleSetupIssues([{ ...ready, is_active: false }, { ...ready, id: "two", car_rates: [] }]),
    [{ kind: "publish", vehicleId: "one" }]);
  assert.deepEqual(vehicleSetupIssues([{ ...ready, is_active: false }, ready]), []);
});

test("listing status uses the database verdict and preserves its specific reason", () => {
  const status = { can_accept: false, reason: "credits", available: 170, minimum: 200 };
  assert.deepEqual(ownerListingIssue(status), { kind: "credits", available: 170, minimum: 200 });
  for (const reason of ["inactive", "qr", "invoice"]) {
    assert.deepEqual(ownerListingIssue({ ...status, reason }), { kind: reason });
  }
  assert.deepEqual(ownerListingIssue(null), { kind: "unknown" });
  assert.equal(ownerListingIssue({ ...status, can_accept: true }), null);
});
