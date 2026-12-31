/** The first year whose semesters are offered (PRD 017). */
const FIRST_YEAR = 1945;

/**
 * A semester of the calendar as people write it: "SoSe 2014" for 2014S
 * and "WS 2014/15" for 2014W.
 */
export function semesterLabel(semester: string): string {
  const year = Number(semester.slice(0, 4));
  return semester.endsWith("S")
    ? `SoSe ${year}`
    : `WS ${year}/${String((year + 1) % 100).padStart(2, "0")}`;
}

/**
 * The semesters to choose from, newest first: those that begin next year
 * back to 1945. today is YYYY-MM-DD.
 */
export function semesterChoices(today: string): readonly string[] {
  const nextYear = Number(today.slice(0, 4)) + 1;
  return Array.from({ length: nextYear - FIRST_YEAR + 1 }, (_, index) => [
    `${nextYear - index}W`,
    `${nextYear - index}S`,
  ]).flat();
}
