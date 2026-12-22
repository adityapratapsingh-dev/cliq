import { AVATAR_MAX_CHARS } from "@/lib/constants";

const MAX_SOURCE_BYTES = 12 * 1024 * 1024;

/** Decoded image source, preferring the cheaper async decoder. */
async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      // Some browsers refuse certain encodings here but still render them.
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("That file isn't a readable image."));
      img.src = url;
    });
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Turns a picked file into a square, downscaled JPEG data URL.
 *
 * Stored inline, so the result is cropped to the centre and kept small enough
 * to stay well under `AVATAR_MAX_CHARS`.
 */
export async function fileToAvatar(file: File, pixels = 160): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Pick an image file (JPG, PNG or WebP).");
  if (file.size > MAX_SOURCE_BYTES) throw new Error("That photo is over 12 MB. Pick a smaller one.");

  const source = await decode(file);
  const side = Math.min(source.width, source.height);
  if (!side) throw new Error("That image looks empty.");

  const canvas = document.createElement("canvas");
  canvas.width = pixels;
  canvas.height = pixels;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't resize images.");

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    source,
    (source.width - side) / 2,
    (source.height - side) / 2,
    side,
    side,
    0,
    0,
    pixels,
    pixels,
  );

  const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
  if (dataUrl.length > AVATAR_MAX_CHARS) throw new Error("That photo is too detailed. Try a different one.");
  return dataUrl;
}
