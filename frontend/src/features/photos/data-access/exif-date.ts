/** The tag of the time a photo was taken (DateTimeOriginal) in Exif. */
const DATE_TIME_ORIGINAL = 0x9003;

/** The pointer to the Exif sub-directory in the first directory. */
const EXIF_POINTER = 0x8769;

/**
 * The time a JPEG was taken, from its Exif data, as an RFC 3339 time in
 * the browser's time zone, which is where cameras take their clock from;
 * null when the file has none or is no JPEG.
 */
export function exifTakenAt(bytes: ArrayBuffer): string | null {
  const view = new DataView(bytes);
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) {
    return null;
  }
  let offset = 2;
  while (offset + 4 <= view.byteLength) {
    const marker = view.getUint16(offset);
    const length = view.getUint16(offset + 2);
    if (marker === 0xffe1 && isExifHeader(view, offset + 4)) {
      return dateIn(view, offset + 10);
    }
    // The image data begins; no metadata follows it.
    if (marker === 0xffda || (marker & 0xff00) !== 0xff00) {
      return null;
    }
    offset += 2 + length;
  }
  return null;
}

function isExifHeader(view: DataView, offset: number): boolean {
  return (
    offset + 6 <= view.byteLength &&
    view.getUint32(offset) === 0x45786966 &&
    view.getUint16(offset + 4) === 0
  );
}

function dateIn(view: DataView, tiff: number): string | null {
  if (tiff + 8 > view.byteLength) {
    return null;
  }
  const little = view.getUint16(tiff) === 0x4949;
  const first = tiff + view.getUint32(tiff + 4, little);
  const exif = entryValue(view, tiff, first, EXIF_POINTER, little);
  if (exif === null) {
    return null;
  }
  const date = entryValue(view, tiff, tiff + exif, DATE_TIME_ORIGINAL, little);
  return date === null ? null : timeOf(view, tiff + date);
}

/** The value or offset of the entry with the tag in a directory. */
function entryValue(
  view: DataView,
  tiff: number,
  directory: number,
  tag: number,
  little: boolean,
): number | null {
  if (directory + 2 > view.byteLength || directory < tiff) {
    return null;
  }
  const count = view.getUint16(directory, little);
  for (let index = 0; index < count; index++) {
    const entry = directory + 2 + index * 12;
    if (entry + 12 > view.byteLength) {
      return null;
    }
    if (view.getUint16(entry, little) === tag) {
      return view.getUint32(entry + 8, little);
    }
  }
  return null;
}

/** "2026:12:12 21:04:05" as an RFC 3339 time in the local time zone. */
function timeOf(view: DataView, offset: number): string | null {
  if (offset + 19 > view.byteLength) {
    return null;
  }
  let text = "";
  for (let index = 0; index < 19; index++) {
    text += String.fromCharCode(view.getUint8(offset + index));
  }
  const match = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(text);
  if (match === null) {
    return null;
  }
  const [, year, month, day, hour, minute, second] = match.map(Number);
  const time = new Date(year, month - 1, day, hour, minute, second);
  return Number.isNaN(time.getTime()) || year < 1900
    ? null
    : time.toISOString();
}
