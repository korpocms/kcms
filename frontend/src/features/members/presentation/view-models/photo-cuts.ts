/** The longest side of an uploaded whole photo, in pixels. */
const MAX_SIDE = 800;

/** The side of an uploaded square, in pixels. */
const SQUARE_SIDE = 400;

/** A square cut of a picture, in the picture's pixels. */
export type PhotoCrop = {
  readonly x: number;
  readonly y: number;
  readonly size: number;
};

/**
 * The size of the chosen image in pixels, upright as the browser shows
 * it, or null if the browser cannot read the image.
 */
export async function photoSize(
  file: Blob,
): Promise<{ readonly width: number; readonly height: number } | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return null;
  }
}

/**
 * The chosen image as JPEGs in base64: whole with at most MAX_SIDE
 * pixels on its longest side, and the crop as a square of SQUARE_SIDE
 * pixels at most, so both fit the API's limits however large the photo
 * from the phone is. Null if the browser cannot read the image.
 */
export async function cutPhoto(
  file: Blob,
  crop: PhotoCrop,
): Promise<{ readonly original: string; readonly square: string } | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const original = jpeg(
      Math.round(bitmap.width * scale),
      Math.round(bitmap.height * scale),
      (context, width, height) =>
        context.drawImage(bitmap, 0, 0, width, height),
    );
    const side = Math.round(Math.min(SQUARE_SIDE, crop.size));
    const square = jpeg(side, side, (context) =>
      context.drawImage(
        bitmap,
        crop.x,
        crop.y,
        crop.size,
        crop.size,
        0,
        0,
        side,
        side,
      ),
    );
    bitmap.close();
    return original === null || square === null ? null : { original, square };
  } catch {
    return null;
  }
}

function jpeg(
  width: number,
  height: number,
  draw: (
    context: CanvasRenderingContext2D,
    width: number,
    height: number,
  ) => void,
): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context === null) {
    return null;
  }
  // JPEG has no transparency, which would turn black.
  context.fillStyle = "white";
  context.fillRect(0, 0, width, height);
  draw(context, width, height);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  return dataUrl.slice(dataUrl.indexOf(",") + 1);
}

/** The largest square in the middle of a picture of width by height pixels. */
export function centredCrop(width: number, height: number): PhotoCrop {
  const size = Math.min(width, height);
  return { x: (width - size) / 2, y: (height - size) / 2, size };
}

/** The image in a base64 data URL, such as a stored photo. */
export function blobOf(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(",");
  const type = dataUrl.slice("data:".length, dataUrl.indexOf(";"));
  const bytes = Uint8Array.from(atob(dataUrl.slice(comma + 1)), (char) =>
    char.charCodeAt(0),
  );
  return new Blob([bytes], { type });
}
