import assert from "node:assert/strict";
import test from "node:test";
import { rentalDateConflict, rentalDays, selectRentalDay } from "../lib/cars/date-selection.ts";

const from = "2026-12-05";
const to = "2026-12-07";
const cutoff = "2026-12-31";

test("pickup must precede return and moving pickup past return clears the end", () => {
  assert.deepEqual(selectRentalDay({}, "to", from, []), { from, to: undefined });
  assert.deepEqual(selectRentalDay({ from }, "to", "2026-12-04", []), { from });
  assert.deepEqual(selectRentalDay({ from, to }, "from", "2026-12-08", []), { from: "2026-12-08", to: undefined });
  assert.deepEqual(selectRentalDay({ from, to }, "to", from, []), {});
  assert.equal(rentalDays(from, to), 2);
});

test("an overlapping return is rejected and the conflict suggests the first free range", () => {
  const days = [
    { start: "2026-12-10", end: "2026-12-10", kind: "blocked" },
    { start: "2026-12-06", end: "2026-12-07", kind: "held" },
  ];
  assert.deepEqual(selectRentalDay({ from }, "to", "2026-12-09", days), { from });
  assert.deepEqual(rentalDateConflict({ from, to }, cutoff, days), {
    day: "2026-12-06", next: { start: "2026-12-11", end: "2026-12-13" },
  });
  assert.deepEqual(rentalDateConflict({ from }, cutoff, days), {
    day: "2026-12-06", next: { start: "2026-12-08", end: "2026-12-09" },
  });
  assert.equal(rentalDateConflict({ from: cutoff }, cutoff, days), null);
});
