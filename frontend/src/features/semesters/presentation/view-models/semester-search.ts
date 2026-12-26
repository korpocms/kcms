import {
  type Criteria,
  criteriaFor,
  type DateKeyword,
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

/**
 * What the period menu shows for a query: every semester, those still
 * running or to come (endet-ab:heute), those that ended (endet-vor:heute),
 * or custom for an end filter the menu cannot show, such as
 * endet-nach:2024 (PRD 011, "Filter controls write the query").
 */
export type PeriodChoice = "all" | "upcoming" | "past" | "custom";

/** What the order menu shows for a query; custom for one it lacks. */
export type OrderChoice = "newest" | "oldest" | "custom";

/** The keywords that filter by the end of a semester. */
export const END_KEYWORDS: readonly DateKeyword[] = [
  "ends-after",
  "ends-before",
  "ends-since",
  "ends-until",
  "ends-in",
];

/** heute, in both languages, as the value of a date keyword. */
const TODAY_VALUES: readonly string[] = ["heute", "today"];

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

/**
 * What the period menu shows: all without an end filter, upcoming for
 * endet-ab:heute alone, past for endet-vor:heute alone, and custom for
 * any other end filter.
 */
export function periodChoiceOf(query: ParsedQuery): PeriodChoice {
  const ends = query.tokens.flatMap((token) =>
    token.type === "keyword" &&
    (END_KEYWORDS as readonly string[]).includes(token.keyword)
      ? [token]
      : [],
  );
  const [end] = ends;
  if (end === undefined) {
    return "all";
  }
  if (
    ends.length > 1 ||
    end.negated ||
    !TODAY_VALUES.includes(end.value.toLowerCase())
  ) {
    return "custom";
  }
  switch (end.keyword) {
    case "ends-since":
      return "upcoming";
    case "ends-before":
      return "past";
    default:
      return "custom";
  }
}

/**
 * The query with the period the menu chose: every end filter removed,
 * then endet-ab:heute for upcoming or endet-vor:heute for past. The rest
 * of the query stays as typed.
 */
export function withPeriodChoice(
  text: string,
  choice: Exclude<PeriodChoice, "custom">,
): string {
  const rest = withoutEndFilters(text);
  switch (choice) {
    case "all":
      return rest;
    case "upcoming":
      return withKeyword(rest, "ends-since", ["today"]);
    case "past":
      return withKeyword(rest, "ends-before", ["today"]);
  }
}

function withoutEndFilters(text: string): string {
  return END_KEYWORDS.reduce(
    (rest, keyword) => withKeyword(rest, keyword, null),
    text,
  );
}

/**
 * What the order menu shows: newest without sort: or for the start
 * newest first, oldest for the start oldest first.
 */
export function orderChoiceOf(query: ParsedQuery): OrderChoice {
  const sort = criteriaFor(query, "semester")[0]?.sort;
  if (sort === undefined) {
    return "newest";
  }
  if (sort.field !== "start") {
    return "custom";
  }
  return sort.direction === "desc" ? "newest" : "oldest";
}

/**
 * The query with the order the menu chose, written also for the
 * default, newest first, as sort:start-ab; oldest first is sort:start-auf.
 */
export function withOrderChoice(
  text: string,
  order: Exclude<OrderChoice, "custom">,
): string {
  switch (order) {
    case "newest":
      return withSort(text, { field: "start", direction: "desc" });
    case "oldest":
      return withSort(text, { field: "start", direction: "asc" });
  }
}

/** The query without the keywords of the filter menu, for its reset. */
export function withoutFilters(text: string): string {
  return withSort(withoutEndFilters(text), null);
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
