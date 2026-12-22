/**
 * The semester the day, YYYY-MM-DD, belongs to: the latest that started
 * on or before it (PRD 005). Undefined before the first semester. The
 * semesters are newest first.
 */
export function semesterOn<T extends { readonly startsOn: string }>(
  semesters: readonly T[],
  day: string,
): T | undefined {
  return semesters.find((semester) => semester.startsOn <= day);
}

/**
 * The day the semester ends before, YYYY-MM-DD: the start of the next
 * semester. Undefined while no semester follows. The semesters are newest
 * first.
 */
export function semesterEndsBefore(
  semesters: readonly { readonly startsOn: string }[],
  semester: { readonly startsOn: string },
): string | undefined {
  const later = semesters.filter((next) => next.startsOn > semester.startsOn);
  return later[later.length - 1]?.startsOn;
}
