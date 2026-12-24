import { describe, expect, it } from "vitest";
import { exifTakenAt } from "./exif-date";

/**
 * A JPEG start with an Exif segment whose first directory points to an
 * Exif directory holding DateTimeOriginal, in the byte order given.
 */
function jpegWithDate(date: string, little: boolean): ArrayBuffer {
  const tiff: number[] = [];
  const u16 = (value: number) =>
    little
      ? tiff.push(value & 0xff, value >> 8)
      : tiff.push(value >> 8, value & 0xff);
  const u32 = (value: number) =>
    little
      ? tiff.push(
          value & 0xff,
          (value >> 8) & 0xff,
          (value >> 16) & 0xff,
          value >>> 24,
        )
      : tiff.push(
          value >>> 24,
          (value >> 16) & 0xff,
          (value >> 8) & 0xff,
          value & 0xff,
        );
  tiff.push(...(little ? [0x49, 0x49] : [0x4d, 0x4d]));
  u16(42);
  u32(8);
  // The first directory: one entry pointing to the Exif directory at 26.
  u16(1);
  u16(0x8769);
  u16(4);
  u32(1);
  u32(26);
  u32(0);
  // The Exif directory: DateTimeOriginal as 20 ASCII bytes at 44.
  u16(1);
  u16(0x9003);
  u16(2);
  u32(20);
  u32(44);
  u32(0);
  for (const character of `${date}\0`) {
    tiff.push(character.charCodeAt(0));
  }
  const exif = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  const segment = [
    0xff,
    0xe1,
    (exif.length + 2) >> 8,
    (exif.length + 2) & 0xff,
  ];
  return new Uint8Array([0xff, 0xd8, ...segment, ...exif, 0xff, 0xda]).buffer;
}

describe("exifTakenAt", () => {
  it("reads the time a photo was taken in either byte order", () => {
    const expected = new Date(2026, 11, 12, 21, 4, 5).toISOString();
    expect(exifTakenAt(jpegWithDate("2026:12:12 21:04:05", false))).toBe(
      expected,
    );
    expect(exifTakenAt(jpegWithDate("2026:12:12 21:04:05", true))).toBe(
      expected,
    );
  });

  it("knows no time without Exif data or for a blank date", () => {
    expect(
      exifTakenAt(new Uint8Array([0xff, 0xd8, 0xff, 0xda]).buffer),
    ).toBeNull();
    expect(
      exifTakenAt(new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer),
    ).toBeNull();
    expect(exifTakenAt(jpegWithDate("0000:00:00 00:00:00", true))).toBeNull();
  });
});
