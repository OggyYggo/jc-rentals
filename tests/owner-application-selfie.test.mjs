import test from "node:test";
import assert from "node:assert/strict";
import { applicationUploadsSchema } from "../lib/apply/schema.ts";
import { hasImageSignature, isInAppBrowser } from "../lib/apply/selfie.ts";

const selfie = { kind: "selfie_id", name: "selfie-id.jpg", type: "image/jpeg", size: 1024 };

test("selfie is required exactly once while the other application files are optional", () => {
  assert.equal(applicationUploadsSchema.safeParse([selfie]).success, true);
  assert.equal(applicationUploadsSchema.safeParse([]).success, false);
  assert.equal(applicationUploadsSchema.safeParse([selfie, selfie]).success, false);
  assert.equal(applicationUploadsSchema.safeParse([selfie, { kind: "license", name: "license.pdf", type: "application/pdf", size: 1024 }]).success, true);
});

test("upload validation rejects oversized and mismatched selfie files", () => {
  assert.equal(applicationUploadsSchema.safeParse([{ ...selfie, size: 5 * 1024 * 1024 + 1 }]).success, false);
  assert.equal(applicationUploadsSchema.safeParse([{ ...selfie, type: "application/pdf", name: "selfie-id.pdf" }]).success, false);
});

test("image signatures recognize JPEG, PNG and WebP and reject spoofed content", () => {
  assert.equal(hasImageSignature("image/jpeg", Uint8Array.from([0xff, 0xd8, 0xff, 0x00])), true);
  assert.equal(hasImageSignature("image/png", Uint8Array.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])), true);
  assert.equal(hasImageSignature("image/webp", new TextEncoder().encode("RIFF0000WEBP")), true);
  assert.equal(hasImageSignature("image/jpeg", new TextEncoder().encode("fake jpeg")), false);
  assert.equal(hasImageSignature("application/pdf", new TextEncoder().encode("%PDF")), false);
});

test("Facebook, Messenger and Instagram in-app user agents select the camera fallback", () => {
  for (const agent of ["Mozilla FBAN/FBIOS", "Mozilla FB_IAB/FB4A", "Mozilla Instagram 320.0", "Mozilla Messenger"]) {
    assert.equal(isInAppBrowser(agent), true);
  }
  assert.equal(isInAppBrowser("Mozilla/5.0 Safari/605.1.15"), false);
});
