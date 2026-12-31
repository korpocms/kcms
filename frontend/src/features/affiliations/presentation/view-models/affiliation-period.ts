import type { AffiliationStepEntry } from "../../domain/public-api/affiliations-facade";
import type { AffiliationPeriod } from "../views/affiliation-period-text";

/**
 * The time a membership covers: from the semester of its first step,
 * which come by semester, to the one it ended in, null while it lasts.
 * labelOf writes a semester.
 */
export function affiliationPeriod(
  steps: readonly AffiliationStepEntry[],
  endedIn: string | null,
  labelOf: (semester: string) => string,
): AffiliationPeriod {
  const [first] = steps;
  if (endedIn === null) {
    return first === undefined
      ? { kind: "unknown" }
      : { kind: "since", semester: labelOf(first.semester) };
  }
  return first === undefined
    ? { kind: "until", semester: labelOf(endedIn) }
    : { kind: "range", from: labelOf(first.semester), to: labelOf(endedIn) };
}
