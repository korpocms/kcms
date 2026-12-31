import type { affiliationsMessages } from "../messages/affiliations-messages";

/**
 * The time a membership covers, its semesters already written: unknown
 * without a Station and an end, since the first Station while it lasts,
 * from there to its end, within one semester if it began and ended
 * in the same, or only until its end without a Station.
 */
export type AffiliationPeriod =
  | { readonly kind: "unknown" }
  | { readonly kind: "since"; readonly semester: string }
  | { readonly kind: "range"; readonly from: string; readonly to: string }
  | { readonly kind: "within"; readonly semester: string }
  | { readonly kind: "until"; readonly semester: string };

/** The period as text, such as "seit WS 2014/15"; empty if it is unknown. */
export function periodText(
  period: AffiliationPeriod,
  messages: (typeof affiliationsMessages)["de-DE"],
): string {
  switch (period.kind) {
    case "unknown":
      return "";
    case "since":
      return messages.period.since(period.semester);
    case "range":
      return messages.period.range(period.from, period.to);
    case "within":
      return period.semester;
    case "until":
      return messages.period.until(period.semester);
  }
}
