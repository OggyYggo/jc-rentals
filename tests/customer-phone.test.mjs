import assert from "node:assert/strict";
import test from "node:test";
import { needsMobile, normalizeMobile, phonePromptUser } from "../lib/customer-phone.ts";

test("only customer profiles with blank or missing numbers need a mobile number", () => {
  for (const phone of [null, "", "  ", "\t"]) assert.equal(needsMobile({ role: "customer", phone }), true);
  for (const role of ["admin", "owner", "staff", "agent"])
    assert.equal(needsMobile({ role, phone: null }), false);
  assert.equal(needsMobile(null), false);
  assert.equal(needsMobile({ role: "customer", phone: " 09171234567 " }), false);
});

test("mobile numbers keep the signup prefix and drop formatting", () => {
  for (const value of ["0917", "12345", "letters", "091712345678", "+6309171234567", ""])
    assert.equal(normalizeMobile(value), null);
  for (const value of ["09171234567", "0917 123 4567", "(0917) 123-4567"])
    assert.equal(normalizeMobile(value), "09171234567");
  assert.equal(normalizeMobile("+639171234567"), "+639171234567");
  assert.equal(normalizeMobile("639171234567"), "639171234567");
  assert.equal(normalizeMobile("917 123 4567"), "+639171234567");
});

test("customer-role accounts with agent or staff memberships are excluded", async () => {
  const profile = { role: "customer", phone: "  " };
  function db(agents, staff) {
    return {
      rpc: async () => ({ data: agents }),
      from: () => ({ select: () => ({ eq: () => ({ limit: async () => ({ data: staff }) }) }) }),
    };
  }
  assert.equal(await phonePromptUser(db([], []), "user", profile), "user");
  assert.equal(await phonePromptUser(db([{ active: true }], []), "user", profile), null);
  assert.equal(await phonePromptUser(db([], [{ id: "staff" }]), "user", profile), null);
  assert.equal(await phonePromptUser(db([], []), "user", profile, true), null);
  assert.equal(await phonePromptUser(db([], []), "user", null), null);
});
