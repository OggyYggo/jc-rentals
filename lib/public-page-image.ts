import sharp from "sharp";

export const limit = 3 * 1024 * 1024;

export async function processImage(file: File, avatar: boolean) {
  if (file.size > limit) return null;
  const bytes = Buffer.from(await file.arrayBuffer());
  const format =
    bytes.subarray(0, 3).toString("hex") === "ffd8ff"
      ? "jpeg"
      : bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
        ? "png"
        : bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP"
          ? "webp"
          : null;
  if (!format || file.type !== "image/" + format) return null;
  return sharp(bytes, { limitInputPixels: 50000000 })
    .rotate()
    .resize(avatar ? 512 : 1600, avatar ? 512 : 600, { fit: "cover" })
    .webp({ quality: 85 })
    .toBuffer()
    .catch(() => null);
}
