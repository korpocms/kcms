import type { AffiliationStepEntry } from "../../domain/public-api/affiliations-facade";
import type { AffiliationPeriod } from "../views/affiliation-period-text";

/**
 * The time a membership covers: from the semester of its first step,
 * which come by semester, to the one it ended in, null while it lasts.
 * If both are the same, it is within that one. labelOf writes a semester.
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
  if (first === undefined) {
    return { kind: "until", semester: labelOf(endedIn) };
  }
  return first.semester === endedIn
    ? { kind: "within", semester: labelOf(endedIn) }
    : { kind: "range", from: labelOf(first.semester), to: labelOf(endedIn) };
}
