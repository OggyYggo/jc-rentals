import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { processImage, limit } from "../lib/public-page-image.ts";

test("page images are re-encoded to WebP without metadata", async () => {
  for (const format of ["jpeg", "png", "webp"]) {
    const bytes = await sharp({ create: { width: 48, height: 64, channels: 3, background: "#0A47B1" } })
      .withMetadata()
      .toFormat(format)
      .toBuffer();
    const file = new File([bytes], "photo", { type: "image/" + format });
    for (const avatar of [true, false]) {
      const image = await processImage(file, avatar);
      assert.ok(image);
      const info = await sharp(image).metadata();
      assert.deepEqual(
        [info.format, info.width, info.height, info.exif],
        ["webp", avatar ? 512 : 1600, avatar ? 512 : 600, undefined],
      );
    }
    assert.equal(await processImage(new File([bytes], "photo", { type: "text/html" }), true), null);
  }
});

test("page images reject invalid content and oversized files", async () => {
  for (const bytes of [Buffer.from("not a picture"), Buffer.alloc(limit + 1), Buffer.from("ffd8ff", "hex")]) {
    assert.equal(await processImage(new File([bytes], "photo.jpg", { type: "image/jpeg" }), true), null);
  }
});
