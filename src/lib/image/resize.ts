/**
 * Resize a photo in the browser before upload: longest side at most `max` px, WebP (JPEG where the
 * browser can't write WebP), lowering quality until it fits `maxBytes`. Phone photos keep their rotation.
 */
export async function resizePhoto(file: File, max = 1600, maxBytes = 700_000): Promise<{ blob: Blob; width: number; height: number }> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const width = Math.round(bmp.width * scale), height = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, 0, 0, width, height);
  bmp.close();
  const encode = (type: string, q: number) => new Promise<Blob | null>(res => canvas.toBlob(res, type, q));
  let blob: Blob | null = null;
  for (const q of [0.82, 0.7, 0.55, 0.4]) {
    blob = await encode("image/webp", q);
    if (blob?.type !== "image/webp") blob = await encode("image/jpeg", q);
    if (blob && blob.size <= maxBytes) break;
  }
  if (!blob || blob.size > maxBytes) throw new Error("too_big");
  return { blob, width, height };
}
