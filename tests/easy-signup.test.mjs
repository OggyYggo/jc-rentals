import assert from "node:assert/strict";
import test from "node:test";
import { emailCodeCooldownMs, emailCodeWindowMs, normalizeEmailCode, reserveEmailCode } from "../lib/auth/email-code.ts";
import { passwordWords } from "../lib/auth/password-words.ts";
import { validatePassword } from "../lib/auth/password-policy.ts";

test("suggestions draw from 2,048 distinct short words and new passwords cap UTF-8 bytes", () => {
  assert.equal(new Set(passwordWords).size, 2048);
  assert.equal(passwordWords.length, 2048);
  assert.ok(passwordWords.every(word => /^[a-z]{4,7}$/.test(word)));
  const phrase = "my boat ride ";
  assert.deepEqual(validatePassword(phrase + "é".repeat(29) + "a"), []);
  assert.deepEqual(validatePassword(phrase + "é".repeat(30)), ["bytes"]);
});

test("pasted codes preserve leading zeroes and take six digits", () => {
  assert.equal(normalizeEmailCode(" 01 23-45 "), "012345");
  assert.equal(normalizeEmailCode("123456789"), "123456");
});

test("email-code cooldown and hourly limit share a key regardless of email casing", async () => {
  const storage = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
  });
  try {
    const email = "renter@example.test";
    const now = 10_000_000;
    assert.equal(await reserveEmailCode(email, now), true);
    assert.equal(await reserveEmailCode(" RENTER@EXAMPLE.TEST ", now + emailCodeCooldownMs - 1), false);
    for (let i = 1; i < 5; i++) assert.equal(await reserveEmailCode(email, now + i * emailCodeCooldownMs), true);
    assert.equal(await reserveEmailCode(email, now + 5 * emailCodeCooldownMs), false);
    assert.equal(await reserveEmailCode("other@example.test", now + 5 * emailCodeCooldownMs), true);
    assert.equal(await reserveEmailCode(email, now + emailCodeWindowMs), true);
    assert.ok([...storage.keys()].every(key => !key.includes("@")));
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
});
