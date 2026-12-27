import {
  infiniteQueryOptions,
  keepPreviousData,
  queryOptions,
} from "@tanstack/react-query";
import type { SemestersFacade } from "../../domain/public-api/semesters-facade";
import type { AssignmentCriteria } from "./assignment-search";
import type { SemesterCriteria } from "./semester-search";

/**
 * Every query of the feature starts with this key, so a change can
 * invalidate them all at once.
 */
export const SEMESTERS_QUERY_KEY = ["semesters"] as const;

/** How many entries one page of a searched list holds, the API's limit. */
export const SEARCH_PAGE_SIZE = 100;

/**
 * The offset of the next page after the loaded ones, or undefined when
 * every entry found is loaded.
 */
function nextOffset(
  last: { readonly total: number },
  lastCount: number,
  loaded: number,
): number | undefined {
  return lastCount > 0 && loaded < last.total ? loaded : undefined;
}

/**
 * The semesters a search of the semester list finds, page by page. While
 * a changed search loads, the list keeps the semesters of the previous one.
 */
export function semesterSearchQuery(
  facade: SemestersFacade,
  criteria: SemesterCriteria,
) {
  return infiniteQueryOptions({
    queryKey: [...SEMESTERS_QUERY_KEY, "search", criteria],
    queryFn: ({ pageParam }) =>
      facade.searchSemesters({
        ...criteria,
        offset: pageParam,
        limit: SEARCH_PAGE_SIZE,
      }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) =>
      nextOffset(
        last,
        last.semesters.length,
        pages.reduce((sum, page) => sum + page.semesters.length, 0),
      ),
    placeholderData: keepPreviousData,
  });
}

/**
 * The Chargen und Ämter a search of their table finds, page by page.
 * While a changed search loads, the table keeps the rows of the previous
 * one.
 */
export function assignmentSearchQuery(
  facade: SemestersFacade,
  criteria: AssignmentCriteria,
) {
  return infiniteQueryOptions({
    queryKey: [...SEMESTERS_QUERY_KEY, "assignments", criteria],
    queryFn: ({ pageParam }) =>
      facade.searchAssignments({
        ...criteria,
        offset: pageParam,
        limit: SEARCH_PAGE_SIZE,
      }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) =>
      nextOffset(
        last,
        last.assignments.length,
        pages.reduce((sum, page) => sum + page.assignments.length, 0),
      ),
    placeholderData: keepPreviousData,
  });
}

export function semestersQuery(facade: SemestersFacade) {
  return queryOptions({
    queryKey: [...SEMESTERS_QUERY_KEY, "list"],
    queryFn: () => facade.semesters(),
  });
}

/** The Semesterjubiläen of the current and the next semester. */
export function jubileesQuery(facade: SemestersFacade) {
  return queryOptions({
    queryKey: [...SEMESTERS_QUERY_KEY, "jubilees"],
    queryFn: () => facade.jubilees(),
  });
}

export function semesterQuery(facade: SemestersFacade, id: string) {
  return queryOptions({
    queryKey: [...SEMESTERS_QUERY_KEY, "semester", id],
    queryFn: () => facade.semester(id),
  });
}

export function positionsQuery(facade: SemestersFacade) {
  return queryOptions({
    queryKey: [...SEMESTERS_QUERY_KEY, "positions"],
    queryFn: () => facade.positions(),
  });
}

export function memberPositionsQuery(
  facade: SemestersFacade,
  memberId: string,
) {
  return queryOptions({
    queryKey: [...SEMESTERS_QUERY_KEY, "memberPositions", memberId],
    queryFn: () => facade.positionsOfMember(memberId),
  });
}

export function memberChoicesQuery(facade: SemestersFacade) {
  return queryOptions({
    queryKey: [...SEMESTERS_QUERY_KEY, "members"],
    queryFn: () => facade.members(),
  });
}
