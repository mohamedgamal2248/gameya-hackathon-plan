"use client";
// Shrinks a receipt photo in the browser before upload, so it fits the receipts table limit.
const MAX_SIDE = 1400;
const MAX_BASE64 = 650_000;

export async function compressReceipt(file: File): Promise<{ contentType: "image/jpeg"; base64: string }> {
  if (!file.type.startsWith("image/")) throw new Error("not_an_image");
  const bitmap = await createImageBitmap(file);
  let scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  for (let quality = 0.8; ; ) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const base64 = canvas.toDataURL("image/jpeg", quality).split(",")[1];
    if (base64.length <= MAX_BASE64) return { contentType: "image/jpeg", base64 };
    if (quality > 0.45) quality -= 0.15;
    else scale *= 0.75;
    if (scale < 0.1) throw new Error("image_too_large");
  }
}
