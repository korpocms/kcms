/** The longest side the server keeps (ImageSize in the backend). */
const LONGEST_SIDE = 1920;

const QUALITY = 0.9;

/** The side of the copy that decides whether an image is transparent. */
const SAMPLE_SIDE = 256;

/**
 * An image ready to upload: upright, without metadata, and at most 1920
 * pixels on its longer side, as PNG if parts of it are transparent, such
 * as in a logo, else as JPEG; null if the browser cannot read it.
 */
export async function preparePageImage(file: File): Promise<File | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return null;
  }
  const canvas = drawn(bitmap, LONGEST_SIDE);
  const isTransparent = hasTransparency(bitmap);
  bitmap.close();
  if (canvas === null) {
    return null;
  }
  const type = isTransparent ? "image/png" : "image/jpeg";
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, type, QUALITY),
  );
  return blob === null ? null : new File([blob], file.name, { type });
}

function drawn(
  bitmap: ImageBitmap,
  longestSide: number,
): HTMLCanvasElement | null {
  const scale = Math.min(
    1,
    longestSide / Math.max(bitmap.width, bitmap.height),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (context === null) {
    return null;
  }
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function hasTransparency(bitmap: ImageBitmap): boolean {
  const canvas = drawn(bitmap, SAMPLE_SIDE);
  const pixels = canvas
    ?.getContext("2d")
    ?.getImageData(0, 0, canvas.width, canvas.height).data;
  // Every fourth byte is the alpha of a pixel.
  return pixels?.some((byte, index) => index % 4 === 3 && byte < 255) ?? false;
}
