/**
 * The pages a semester's page is opened from, by their name in its
 * address: the timeline of the start page, or the semester list.
 */
export const SEMESTER_ORIGINS = {
  home: "uebersicht",
  semesters: "semester",
} as const;

/** A page a semester's page is opened from. */
export type SemesterOrigin =
  (typeof SEMESTER_ORIGINS)[keyof typeof SEMESTER_ORIGINS];

/**
 * A semester's page's address search: ?von=uebersicht or ?von=semester
 * names the page its back button returns to.
 */
export type SemesterSearch = { readonly von?: SemesterOrigin };

/** Reads a semester's page's search from the address; anything else is none. */
export function validateSemesterSearch(
  search: Record<string, unknown>,
): SemesterSearch {
  const origin = Object.values(SEMESTER_ORIGINS).find(
    (value) => value === search.von,
  );
  return origin === undefined ? {} : { von: origin };
}

/**
 * The page the back button of a semester's page returns to: the one it
 * was opened from; opened from elsewhere, such as a profile, the
 * semester list for those who may use it, else the start page.
 */
export function semesterOriginOf(
  von: SemesterOrigin | undefined,
  seesSemesterList: boolean,
): SemesterOrigin {
  if (von !== undefined) {
    return von;
  }
  return seesSemesterList ? SEMESTER_ORIGINS.semesters : SEMESTER_ORIGINS.home;
}
