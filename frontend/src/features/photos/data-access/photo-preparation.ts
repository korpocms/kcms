import { exifTakenAt } from "./exif-date";

/** The longest side a photo is uploaded with (ADR 048). */
const LONGEST_SIDE = 3000;

const QUALITY = 0.9;

/**
 * A photo ready to upload: a JPEG of at most 3000 pixels on its longer
 * side, upright, without metadata, and the time it was taken, if the
 * original said.
 */
export type PreparedPhoto = {
  readonly file: File;
  readonly takenAt: string | null;
};

/**
 * Decodes the image in the browser, which also reads HEIC where the
 * browser can, such as Safari, turns it upright, scales it down, and
 * encodes it as JPEG; null if the browser cannot read it. Large phone
 * photos thus never reach the server whole.
 */
export async function preparePhoto(file: File): Promise<PreparedPhoto | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return null;
  }
  const scale = Math.min(
    1,
    LONGEST_SIDE / Math.max(bitmap.width, bitmap.height),
  );
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context === null) {
    bitmap.close();
    return null;
  }
  // Transparent parts of a PNG turn white, as JPEG has no alpha.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", QUALITY),
  );
  if (blob === null) {
    return null;
  }
  return {
    file: new File([blob], jpegName(file.name), { type: "image/jpeg" }),
    takenAt: file.type === "image/jpeg" ? await takenAtOf(file) : null,
  };
}

/** When the photo was taken, or null if the file does not say. */
async function takenAtOf(file: File): Promise<string | null> {
  let bytes: ArrayBuffer;
  try {
    bytes = await file.arrayBuffer();
  } catch {
    // The file was moved or deleted after the browser decoded it.
    return null;
  }
  return exifTakenAt(bytes);
}

/** The name with the extension of a JPEG, such as "IMG_2041.jpg". */
export function jpegName(name: string): string {
  const base = name.replace(/\.[^./]*$/, "");
  return `${base === "" ? "Foto" : base}.jpg`;
}
