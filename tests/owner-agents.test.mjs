import assert from "node:assert/strict";
import test from "node:test";
import { agentAcceptPath, agentConfirmationReturnPath, agentEarnings, agentVehicleLink, validMarkup } from "../lib/agents/model.ts";
import { bookingRevenue } from "../lib/booking-revenue.ts";
import { downPaymentQuote } from "../lib/payment-format.ts";

test("agent links preserve rental mode and accept paths stay local", () => {
  const id = "10000000-0000-4000-8000-000000000001";
  const url = new URL(agentVehicleLink({ car_id:id, mode:"with_driver" },id),"https://example.test");
  assert.equal(url.pathname,`/cars/${id}`);
  assert.equal(url.searchParams.get("mode"),"driver");
  assert.equal(url.searchParams.get("ref"),id);
  const accept = "/agent/accept?token=" + "a".repeat(64);
  assert.equal(agentAcceptPath(accept),accept);
  assert.equal(agentAcceptPath("https://example.test" + accept),null);
  assert.equal(agentAcceptPath(accept + "&next=/owner"),null);
});

test("signup confirmation recovers only a local agent invitation from the auth callback", () => {
  const origin = "https://example.test";
  const accept = "/agent/accept?token=" + "a".repeat(64);
  const next = encodeURIComponent(accept);
  const callback = `${origin}/auth/callback?next=${next}`;
  const confirmation = new URL("/auth/confirm", origin);
  confirmation.searchParams.set("redirect_to", callback);
  assert.equal(agentConfirmationReturnPath(new URL(confirmation.href).searchParams.get("redirect_to"), origin), accept);
  assert.equal(agentConfirmationReturnPath(`https://other.test/auth/callback?next=${next}`, origin), null);
  assert.equal(agentConfirmationReturnPath(`${origin}/other?next=${next}`, origin), null);
  assert.equal(agentConfirmationReturnPath(`${origin}/auth/callback?next=/account/welcome`, origin), null);
  assert.equal(agentConfirmationReturnPath(null, origin), null);
});

test("markup allows zero and cents and rejects values beyond the effective cap", () => {
  assert.equal(validMarkup(0,0),true);
  assert.equal(validMarkup(200,200),true);
  assert.equal(validMarkup(300,200),false);
  assert.equal(validMarkup(1600,1500),false);
  for (const amount of [-1,0.001,NaN,Infinity]) assert.equal(validMarkup(amount),false);
});

test("agent booking example separates customer total, owner revenue and owed earnings", () => {
  assert.deepEqual(downPaymentQuote(3600,0.3),{ dueNow:1080,balanceAtPickup:2520,percent:30 });
  assert.equal(bookingRevenue({ status:"completed", total_price:3600, agent_markup_total:600, cancel_fee_amount:0 }),3000);
  assert.equal(bookingRevenue({ status:"cancelled", total_price:3600, agent_markup_total:600, cancel_fee_amount:540 }),450);
  assert.deepEqual(agentEarnings([
    { status:"owed", amount:600 },{ status:"pending", amount:900 },{ status:"void", amount:400 },{ status:"paid", amount:300 },
  ]),{ owed:600,paid:300 });
});
