/** The longest side of an uploaded photo, in pixels. */
const MAX_SIDE = 800;

/**
 * The chosen image as a JPEG of at most MAX_SIDE pixels on its longest
 * side, in base64, so it fits the API's limits however large the photo
 * from the phone is. Null if the browser cannot read the image.
 */
export async function shrinkPhoto(file: File): Promise<string | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas
      .getContext("2d")
      ?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    return dataUrl.slice(dataUrl.indexOf(",") + 1);
  } catch {
    return null;
  }
}
