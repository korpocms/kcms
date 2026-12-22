import {
  semesterEndsBefore as endsBefore,
  semesterOn as on,
} from "../../domain/public-api/semesters-facade";

/**
 * The semester the day, YYYY-MM-DD, belongs to, for the rest of the
 * frontend; see semesterOn of the Semesters facade, the one rule.
 */
export function semesterOn<T extends { readonly startsOn: string }>(
  semesters: readonly T[],
  day: string,
): T | undefined {
  return on(semesters, day);
}

/**
 * The day the semester ends before, YYYY-MM-DD, for the rest of the
 * frontend; see semesterEndsBefore of the Semesters facade, the one rule.
 */
export function semesterEndsBefore(
  semesters: readonly { readonly startsOn: string }[],
  semester: { readonly startsOn: string },
): string | undefined {
  return endsBefore(semesters, semester);
}
