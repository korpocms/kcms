import {
  definePagedRead,
  defineRead,
  type PagedReadState,
} from "../../../../core/query/public-api/read";
import type { SemestersFacade } from "../../domain/public-api/semesters-facade";
import type { AssignmentCriteria } from "./assignment-search";
import type { SemesterCriteria } from "./semester-search";
import type { MoreEntries } from "../views/semesters-view";

/**
 * Every read of the feature starts with this key, so a change can
 * invalidate them all at once.
 */
export const SEMESTERS_KEY = ["semesters"] as const;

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
 * What is after the pages of a search. After a failed refresh they stay,
 * so the number of entries loaded says whether there are more.
 */
export function moreOf(
  pages: PagedReadState<unknown>,
  loaded: number,
  total: number,
): MoreEntries {
  switch (pages.kind) {
    case "idle":
    case "loading":
      return "none";
    case "failed":
      return loaded < total ? "available" : "none";
    case "loaded":
      return pages.more;
  }
}

/**
 * The semesters a search of the semester list finds, page by page. While
 * a changed search loads, the list keeps the semesters of the previous one.
 */
export const semesterSearchRead = (
  facade: SemestersFacade,
  criteria: SemesterCriteria,
) =>
  definePagedRead({
    key: [...SEMESTERS_KEY, "search", criteria],
    run: (offset, signal) =>
      facade.searchSemesters(
        {
          ...criteria,
          offset,
          limit: SEARCH_PAGE_SIZE,
        },
        signal,
      ),
    first: 0,
    next: (last, pages) =>
      nextOffset(
        last,
        last.semesters.length,
        pages.reduce((sum, page) => sum + page.semesters.length, 0),
      ),
    keepsPrevious: true,
  });

/**
 * The Chargen und Ämter a search of their table finds, page by page.
 * While a changed search loads, the table keeps the rows of the previous
 * one.
 */
export const assignmentSearchRead = (
  facade: SemestersFacade,
  criteria: AssignmentCriteria,
) =>
  definePagedRead({
    key: [...SEMESTERS_KEY, "assignments", criteria],
    run: (offset, signal) =>
      facade.searchAssignments(
        {
          ...criteria,
          offset,
          limit: SEARCH_PAGE_SIZE,
        },
        signal,
      ),
    first: 0,
    next: (last, pages) =>
      nextOffset(
        last,
        last.assignments.length,
        pages.reduce((sum, page) => sum + page.assignments.length, 0),
      ),
    keepsPrevious: true,
  });

export const semestersRead = (facade: SemestersFacade) =>
  defineRead({
    key: [...SEMESTERS_KEY, "list"],
    run: (signal) => facade.semesters(signal),
  });

/** The Semesterjubiläen of the current and the next semester. */
export const jubileesRead = (facade: SemestersFacade) =>
  defineRead({
    key: [...SEMESTERS_KEY, "jubilees"],
    run: (signal) => facade.jubilees(signal),
  });

export const semesterRead = (facade: SemestersFacade, id: string) =>
  defineRead({
    key: [...SEMESTERS_KEY, "semester", id],
    run: (signal) => facade.semester(id, signal),
  });

export const positionsRead = (facade: SemestersFacade) =>
  defineRead({
    key: [...SEMESTERS_KEY, "positions"],
    run: (signal) => facade.positions(signal),
  });

export const memberPositionsRead = (
  facade: SemestersFacade,
  memberId: string,
) =>
  defineRead({
    key: [...SEMESTERS_KEY, "memberPositions", memberId],
    run: (signal) => facade.positionsOfMember(memberId, signal),
  });

export const memberChoicesRead = (facade: SemestersFacade) =>
  defineRead({
    key: [...SEMESTERS_KEY, "members"],
    run: (signal) => facade.members(signal),
  });

export const settingsRead = (facade: SemestersFacade) =>
  defineRead({
    key: [...SEMESTERS_KEY, "settings"],
    run: (signal) => facade.settings(signal),
  });
