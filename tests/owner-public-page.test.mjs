import test from "node:test";
import assert from "node:assert/strict";
import { containsContactDetails } from "../lib/public-page.ts";

test("public profiles block contact details while allowing pickup descriptions", () => {
  for (const value of [
    "0912 345 6789",
    "+63",
    "1234567",
    "a@example.com",
    "@island",
    "m.me/foo",
    "https://test",
    "fb.com",
    "wa.me/123",
    "t.me/name",
    "facebook.com",
  ]) {
    assert.equal(containsContactDetails(value), true, value);
  }
  for (const value of ["Panglao Airport", "Pier 2", "Island trips", "Open 7 days a week"]) {
    assert.equal(containsContactDetails(value), false, value);
  }
});
