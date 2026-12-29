/** The side of the favicon in pixels, the most the API accepts. */
const SIDE = 256;

/**
 * Decodes the image in the browser, turns it upright, and draws it whole
 * and centred on a transparent square, encoded as PNG; null if the
 * browser cannot read it. A small image grows to the square.
 */
export async function prepareFavicon(file: Blob): Promise<File | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = SIDE;
  canvas.height = SIDE;
  const context = canvas.getContext("2d");
  if (context === null) {
    bitmap.close();
    return null;
  }
  const scale = SIDE / Math.max(bitmap.width, bitmap.height);
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  context.imageSmoothingQuality = "high";
  context.drawImage(
    bitmap,
    Math.round((SIDE - width) / 2),
    Math.round((SIDE - height) / 2),
    width,
    height,
  );
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  return blob === null
    ? null
    : new File([blob], "favicon.png", { type: "image/png" });
}
