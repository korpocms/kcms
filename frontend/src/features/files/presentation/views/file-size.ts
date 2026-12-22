import type { Format } from "../../../../core/i18n/public-api/format";
import type { filesMessages } from "../messages/files-messages";

type Messages = (typeof filesMessages)["de-DE"];

export const BYTES_PER_MEGABYTE = 1024 * 1024;

/**
 * A size in bytes as the list shows it: B, KB, MB, or GB, with one decimal
 * above a megabyte.
 */
export function fileSize(
  bytes: number,
  messages: Messages,
  format: Format,
): string {
  const unit = [
    { below: 1024, divisor: 1, text: messages.size.bytes, decimals: 0 },
    {
      below: BYTES_PER_MEGABYTE,
      divisor: 1024,
      text: messages.size.kilobytes,
      decimals: 0,
    },
    {
      below: BYTES_PER_MEGABYTE * 1024,
      divisor: BYTES_PER_MEGABYTE,
      text: messages.size.megabytes,
      decimals: 1,
    },
    {
      below: Number.POSITIVE_INFINITY,
      divisor: BYTES_PER_MEGABYTE * 1024,
      text: messages.size.gigabytes,
      decimals: 1,
    },
  ].filter((candidate) => bytes < candidate.below);
  return unit
    .slice(0, 1)
    .map(({ divisor, text, decimals }) =>
      text(format.number(round(bytes / divisor, decimals))),
    )
    .join("");
}

export function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}
