import {
  type Criteria,
  criteriaFor,
  defaultSort,
  type ParsedQuery,
  withKeyword,
  withSort,
} from "../../../../core/search-query/public-api/search-query";
import type {
  DayRange,
  FoundSemester,
  SemesterSearch,
} from "../../domain/public-api/semesters-facade";
import type { FoundSemesterItem, Guesses } from "../views/semesters-view";

/** A semester search without its page. */
export type SemesterCriteria = Omit<SemesterSearch, "offset" | "limit">;

const EMPTY_CRITERIA: Criteria = {
  words: [],
  phrases: [],
  excluded: [],
  filters: [],
  dates: [],
};

/**
 * The request of v1/semesters.search for a query of the semester list.
 * The view allows no OR, so the query has one group at most. Without
 * sort: the list shows the newest semester first, also with words (PRD
 * 011, "Results can be sorted").
 */
export function semesterCriteriaOf(query: ParsedQuery): SemesterCriteria {
  const criteria = criteriaFor(query, "semester")[0] ?? EMPTY_CRITERIA;
  const sort = criteria.sort ?? defaultSort("semester");
  return {
    words: criteria.words,
    phrases: criteria.phrases,
    excluded: criteria.excluded,
    starts: rangesOf(criteria, "start"),
    ends: rangesOf(criteria, "end"),
    sort: { field: "start", direction: sort.direction },
  };
}

function rangesOf(criteria: Criteria, field: "start" | "end"): DayRange[] {
  return criteria.dates
    .filter((date) => date.field === field)
    .map((date) => ({
      ...(date.from === undefined ? {} : { from: date.from }),
      ...(date.to === undefined ? {} : { to: date.to }),
    }));
}

/** Whether the criteria search for something, not every semester. */
export function narrowsSemesters(criteria: SemesterCriteria): boolean {
  return (
    criteria.words.length > 0 ||
    criteria.phrases.length > 0 ||
    criteria.excluded.length > 0 ||
    criteria.starts.length > 0 ||
    criteria.ends.length > 0
  );
}

/** The query without the keywords of the filter menu, for its reset. */
export function withoutFilters(text: string): string {
  return withSort(withKeyword(text, "period", null), null);
}

/**
 * How a semester found shows what it matched: the parts of its name, in
 * the guess look when the name only resembles the words.
 */
export function semesterMatchOf(
  semester: FoundSemester,
): Pick<FoundSemesterItem, "highlights" | "isGuess"> {
  return { highlights: semester.highlights, isGuess: semester.guessed };
}

/**
 * Whether some of the results found are only guesses, for semesters and
 * for Chargen und Ämter alike.
 */
export function guessesOf(
  found: readonly { readonly guessed: boolean }[],
): Guesses {
  return found.some((entry) => entry.guessed) ? "some" : "none";
}
