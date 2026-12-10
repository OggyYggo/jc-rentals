import assert from "node:assert/strict";
import test from "node:test";
import { cancellationPreview } from "../lib/cancellation.ts";

test("cancellation preview uses the pickup date and reference pickup time", () => {
  const preview = cancellationPreview({ start: "2026-12-20", pickupHour: 8, hours: 24, reservation: 1305, percent: 50 });
  assert.equal(preview.deadline?.toISOString(), "2026-12-19T00:00:00.000Z");
  assert.equal(preview.fee, 652.5);
  assert.equal(preview.refund, 652.5);
});

test("cancellation preview uses a selected driver pickup time", () => {
  const preview = cancellationPreview({ start: "2026-12-20", pickupTime: "10:30", hours: 24, pickupHour: undefined, reservation: 1000, percent: 25 });
  assert.equal(preview.deadline?.toISOString(), "2026-12-19T02:30:00.000Z");
});

test("missing dates and pickup times do not create a cutoff date", () => {
  assert.equal(cancellationPreview({ hours: 24, pickupHour: 8, reservation: 500, percent: 50 }).deadline, null);
  assert.equal(cancellationPreview({ start: "2026-12-20", hours: 24, pickupHour: undefined, reservation: 500, percent: 50 }).deadline, null);
});

test("zero reservation and boundary percentages calculate the exact fee", () => {
  assert.deepEqual(cancellationPreview({ start: "2026-12-20", pickupHour: 8, hours: 24, reservation: 0, percent: 50 }), {
    deadline: new Date("2026-12-19T00:00:00.000Z"), fee: 0, refund: 0,
  });
  assert.equal(cancellationPreview({ reservation: 1000, percent: 0, pickupHour: 8, hours: 24 }).fee, 0);
  assert.equal(cancellationPreview({ reservation: 1000, percent: 100, pickupHour: 8, hours: 24 }).fee, 1000);
});
