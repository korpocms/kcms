import {
  type InfiniteData,
  type UseInfiniteQueryResult,
  useInfiniteQuery,
} from "@tanstack/react-query";
import type { ParsedQuery } from "../../../../core/search-query/public-api/search-query";
import {
  queryMarks,
  useViewQuery,
  viewQueryHint,
} from "../../../../core/search-query/public-api/view-query";
import type {
  AssignmentPage,
  FoundAssignment,
  SemestersFacade,
} from "../../domain/public-api/semesters-facade";
import type {
  ChargenColumn,
  ChargenRow,
  ChargenState,
  ChargenTableState,
} from "../views/chargen-view";
import type { MoreEntries, SearchFieldState } from "../views/semesters-view";
import {
  type AssignmentCriteria,
  assignmentCriteriaOf,
  assignmentSortOf,
  dischargedChoiceOf,
  narrowsAssignments,
  typeChoiceOf,
  withAssignmentSort,
  withDischargedChoice,
  withTypeChoice,
  withoutFilters,
} from "./assignment-search";
import { assignmentSearchQuery } from "./semester-queries";
import type { QueryChange } from "./use-semesters-view-model";

/**
 * What the table of Chargen und Ämter takes from its address: the query,
 * the action that changes it, the address of a query in the global
 * search, and the action that opens a member, without which rows lead
 * nowhere.
 */
export type ChargenAddress = {
  readonly query: string;
  readonly onQueryChange: (query: string, change: QueryChange) => void;
  readonly globalSearchHref: (query: string) => string;
  readonly onOpenMember?: (memberId: string) => void;
};

const COLUMNS: readonly ChargenColumn[] = ["semester", "position", "member"];

/**
 * The state and actions of the table of Chargen und Ämter (PRD 011): the
 * assignments the query finds, page by page. The server searches them
 * once typing pauses; the filter menu and the column headers read their
 * choice from the query and write it there.
 */
export function useChargenViewModel(
  facade: SemestersFacade,
  address: ChargenAddress,
) {
  const query = useViewQuery("assignments", address.query);
  const isInvalid = query.settled.problems.length > 0;
  const criteria = assignmentCriteriaOf(query.settled);
  const pages = useInfiniteQuery({
    ...assignmentSearchQuery(facade, criteria ?? NOTHING),
    enabled: !isInvalid && criteria !== null,
  });
  const typed = query.parsed;
  const sort = assignmentSortOf(typed);
  // A control writes the query and searches for it at once.
  const writeQuery = (text: string): void => {
    query.settle(text);
    address.onQueryChange(text, "control");
  };

  const state: ChargenState = {
    search: searchField(typed, address.globalSearchHref),
    filter: {
      type: typeChoiceOf(typed),
      discharged: dischargedChoiceOf(typed),
    },
    sort: {
      column: sort.field,
      direction: sort.direction === "asc" ? "ascending" : "descending",
    },
    table: tableState(isInvalid, criteria, pages),
  };
  const onOpenMember = address.onOpenMember;
  const assignments = (pages.data?.pages ?? []).flatMap(
    (page) => page.assignments,
  );

  return {
    state,
    onQueryChange: (text: string) => {
      query.type(text);
      address.onQueryChange(text, "typing");
    },
    onTypeChange: (type: "both" | "charge" | "office") =>
      writeQuery(withTypeChoice(typed.text, type)),
    onDischargedChange: (discharged: "any" | "yes" | "no") =>
      writeQuery(withDischargedChoice(typed, discharged)),
    onFilterReset: () => writeQuery(withoutFilters(typed.text)),
    onSortChange: (id: string, ascending: boolean) => {
      const column = COLUMNS.find((candidate) => candidate === id);
      if (column !== undefined) {
        writeQuery(
          withAssignmentSort(typed.text, {
            field: column,
            direction: ascending ? "asc" : "desc",
          }),
        );
      }
    },
    // A member who is gone has no page to open.
    onRowAction:
      onOpenMember === undefined
        ? undefined
        : (rowId: string) => {
            const assignment = assignments.find(
              (candidate) => rowIdOf(candidate) === rowId,
            );
            if (assignment !== undefined && assignment.memberName !== "") {
              onOpenMember(assignment.memberId);
            }
          },
    onLoadMore: () => {
      void pages.fetchNextPage();
    },
  };
}

/** Criteria for the disabled search when no assignment can match. */
const NOTHING: AssignmentCriteria = {
  words: [],
  phrases: [],
  excluded: [],
  members: [],
  semesters: [],
  positions: [],
  kinds: [],
  discharged: null,
  starts: [],
  sort: { field: "semester", direction: "desc" },
};

type AssignmentPages = UseInfiniteQueryResult<
  InfiniteData<AssignmentPage, number>,
  Error
>;

function searchField(
  parsed: ParsedQuery,
  globalSearchHref: (query: string) => string,
): SearchFieldState {
  const hint = viewQueryHint(parsed);
  return {
    query: parsed.text,
    marks: queryMarks(parsed),
    hint:
      hint === "none"
        ? { kind: "none" }
        : { kind: hint, href: globalSearchHref(parsed.text) },
  };
}

/**
 * The table for the settled query: invalid while it has problems,
 * nothing found when no assignment can match, empty when no position was
 * ever held, else the rows found.
 */
function tableState(
  isInvalid: boolean,
  criteria: AssignmentCriteria | null,
  pages: AssignmentPages,
): ChargenTableState {
  if (isInvalid) {
    return { kind: "invalid" };
  }
  if (criteria === null) {
    return { kind: "nothing-found" };
  }
  if (pages.isPending) {
    return { kind: "loading" };
  }
  if (pages.isError && pages.data === undefined) {
    return { kind: "failed" };
  }
  const loaded = pages.data?.pages ?? [];
  const assignments = loaded.flatMap((page) => page.assignments);
  if (assignments.length === 0) {
    return narrowsAssignments(criteria)
      ? { kind: "nothing-found" }
      : { kind: "empty" };
  }
  return {
    kind: "loaded",
    rows: assignments.map(row),
    total: loaded.at(-1)?.total ?? assignments.length,
    more: moreOf(pages),
  };
}

/** A row's ID: who held which position in which semester. */
function rowIdOf(assignment: FoundAssignment): string {
  return `${assignment.semesterId}|${assignment.positionId}|${assignment.memberId}`;
}

function row(assignment: FoundAssignment): ChargenRow {
  const highlights = assignment.highlights;
  return {
    id: rowIdOf(assignment),
    semester: {
      name: assignment.semesterName,
      highlights: highlights.semesterName,
    },
    position: {
      name: assignment.positionName,
      abbreviation:
        assignment.abbreviation === null
          ? { kind: "none" }
          : { kind: "abbreviation", text: assignment.abbreviation },
      highlights: highlights.positionName,
    },
    member:
      assignment.memberName === ""
        ? { kind: "unknown" }
        : {
            kind: "known",
            id: assignment.memberId,
            name: assignment.memberName,
            highlights: highlights.memberName,
          },
    discharged: !assignment.isCharge
      ? "office"
      : assignment.isDischarged
        ? "yes"
        : "no",
  };
}

function moreOf(pages: AssignmentPages): MoreEntries {
  if (pages.isFetchNextPageError) {
    return "failed";
  }
  if (pages.isFetchingNextPage) {
    return "loading";
  }
  return pages.hasNextPage ? "available" : "none";
}
