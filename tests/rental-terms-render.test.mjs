import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RentalTerms } from "../components/customer/rental-terms.tsx";

const baseProps = {
  start: "2026-12-20",
  hours: 24,
  percent: 50,
  pickupHour: 8,
  reservation: 1305,
  withDriver: false,
  paymentMethods: [{ provider: "gcash" }],
};

function render(props = {}) {
  return renderToStaticMarkup(createElement(RentalTerms, { ...baseProps, ...props }));
}

test("self-drive terms show cutoff, refund details, requirements, note, payments and terms link", () => {
  const markup = render({ rate: {
    mode: "self_drive", notes: "Return the car clean.", fuel_policy: "Full-to-full", mileage_limit: "200 km/day",
    minimum_age: 21, license_required: true, included_hours: null, overtime_per_hour: null,
    fuel_included: false, driver_meals_included: false, accommodation_included: false, coverage_area: null,
  } });
  assert.match(markup, /<details id="rental-terms"/);
  assert.match(markup, /terms-chip[^>]*>Free cancellation until/);
  assert.match(markup, /How cancelling works/);
  assert.match(markup, /Before the cutoff/);
  assert.match(markup, /After the cutoff/);
  assert.match(markup, /₱1,305\.00/);
  assert.match(markup, /₱652\.50/);
  assert.match(markup, /Driver’s license/);
  assert.match(markup, /Minimum age/);
  assert.match(markup, /Full-to-full/);
  assert.match(markup, /200 km\/day/);
  assert.match(markup, /Return the car clean\./);
  assert.match(markup, /GCash/);
  assert.match(markup, /href="\/terms#cancellation"/);
});

test("missing rate data hides requirements and absent notes or payment methods hide their sections", () => {
  const markup = render({ rate: undefined, paymentMethods: [] });
  assert.doesNotMatch(markup, /Requirements/);
  assert.doesNotMatch(markup, /Note from the owner/);
  assert.doesNotMatch(markup, /Accepted payments/);
});

test("with-driver terms display included and not-included labels as text", () => {
  const markup = render({ withDriver: true, rate: {
    mode: "with_driver", notes: null, fuel_policy: null, mileage_limit: null, minimum_age: null,
    license_required: false, included_hours: 10, overtime_per_hour: 500,
    fuel_included: true, driver_meals_included: false, accommodation_included: false, coverage_area: "Bohol Island",
  } });
  assert.match(markup, /Included hours/);
  assert.match(markup, /Extra hour price/);
  assert.match(markup, /Fuel/);
  assert.match(markup, /Included/);
  assert.match(markup, /Not included/);
  assert.match(markup, /Driver meals/);
  assert.match(markup, /Accommodation/);
  assert.match(markup, /Bohol Island/);
});
