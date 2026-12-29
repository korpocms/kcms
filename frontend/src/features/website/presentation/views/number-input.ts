/** More digits than any bound needs, few enough to stay exact. */
const MAX_DIGITS = 9;

/** The text of a number in its input, empty without a number. */
export function numberText(number: number | null): string {
  return number === null ? "" : String(number);
}

/** The number of the digits in an input, or null without any. */
export function numberOf(text: string): number | null {
  // ponytail: no minus sign; allow it once a field has a negative bound.
  const digits = text.replace(/\D/g, "").slice(0, MAX_DIGITS);
  return digits === "" ? null : Number(digits);
}
