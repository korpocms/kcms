import {
  latestData,
  type PagedReadState,
} from "../../../../core/query/public-api/read";
import { usePagedRead } from "../../../../core/query/public-api/use-read";
import {
  type QuerySuggestion,
  useQuerySearch,
  withoutDates,
} from "../../../../core/search-query/public-api/query-search";
import type {
  AssignmentPage,
  SemestersFacade,
} from "../../domain/public-api/semesters-facade";
import type {
  ChargenAnswer,
  ChargenColumn,
  ChargenState,
  ChargenSuggestion,
  ChargenTableState,
} from "../views/chargen-view";
import {
  type AssignmentCriteria,
  assignmentCriteriaOf,
  assignmentSortOf,
  chargenRowOf,
  rowIdOf,
  narrowsAssignments,
  withAssignmentSort,
  withoutFilters,
} from "./assignment-search";
import { assignmentSearchRead, moreOf } from "./semester-queries";
import { guessesOf } from "./semester-search";
import type { QueryChange } from "./use-semesters-view-model";

/**
 * What the table of Chargen und Ämter takes from its address: the query,
 * the action that changes it, and the action that opens a member,
 * without which rows lead nowhere.
 */
export type ChargenAddress = {
  readonly query: string;
  readonly onQueryChange: (query: string, change: QueryChange) => void;
  readonly onOpenMember?: (memberId: string) => void;
};

const COLUMNS: readonly ChargenColumn[] = ["semester", "position", "member"];

/**
 * The state and actions of the table of Chargen und Ämter (PRD 011): the
 * assignments the query finds, page by page. The server searches them
 * once typing pauses; the filter menu and the column headers read their
 * choice from the query and write it there. A discharged filter shows as
 * a tag (ADR 049).
 */
export function useChargenViewModel(
  facade: SemestersFacade,
  address: ChargenAddress,
) {
  // The view names the answers.
  const query = useQuerySearch<never>({
    view: "assignments",
    text: address.query,
    onText: address.onQueryChange,
    filters: [
      {
        keyword: "type",
        offers: "every",
        // typ:position names both kinds.
        values: [
          {
            id: "charge",
            value: "charge",
            spellings: ["position"],
            label: "charge",
          },
          {
            id: "office",
            value: "office",
            spellings: ["amt", "position"],
            label: "amt",
          },
        ],
      },
      {
        keyword: "discharged",
        offers: "every",
        values: [
          { id: "yes", value: "yes", spellings: ["ja"], label: "ja" },
          { id: "no", value: "no", spellings: ["nein"], label: "nein" },
          { id: "open", value: "open", spellings: ["offen"], label: "offen" },
        ],
      },
    ],
    dates: ["date"],
  });
  const isInvalid = query.settled.problems.length > 0;
  const criteria = assignmentCriteriaOf(query.settled);
  const pages = usePagedRead(
    isInvalid || criteria === null
      ? null
      : assignmentSearchRead(facade, criteria),
  );
  const typed = query.parsed;
  const sort = assignmentSortOf(typed);

  const state: ChargenState = {
    search: {
      query: query.search.query,
      marks: query.search.marks,
      problems: query.search.problems,
      completions: query.search.completions,
    },
    suggestions: query.search.suggestions.map(suggestionOf),
    sections: query.sections,
    dateSections: query.dateSections,
    sort: {
      column: sort.field,
      direction: sort.direction === "asc" ? "ascending" : "descending",
    },
    table: tableState(isInvalid, criteria, pages.state),
  };
  const onOpenMember = address.onOpenMember;
  const assignments = (latestData(pages.state) ?? []).flatMap(
    (page) => page.assignments,
  );

  return {
    state,
    onQueryChange: query.search.onQueryChange,
    onQueryCommit: query.search.onCommit,
    onFilterReset: () =>
      query.write(withoutDates(withoutFilters(typed.text), ["date"])),
    onSortChange: (id: string, ascending: boolean) => {
      const column = COLUMNS.find((candidate) => candidate === id);
      if (column !== undefined) {
        query.write(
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
    onLoadMore: pages.loadMore,
  };
}

function isAnswer(id: string): id is ChargenAnswer {
  return id === "yes" || id === "no" || id === "open";
}

function suggestionOf(suggestion: QuerySuggestion<never>): ChargenSuggestion {
  const answer = suggestion.valueId;
  return {
    id: suggestion.id,
    label: isAnswer(answer)
      ? { kind: "answer", answer }
      : { kind: "text", text: suggestion.label },
    onSelect: suggestion.onSelect,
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
  pages: PagedReadState<AssignmentPage>,
): ChargenTableState {
  if (isInvalid) {
    return { kind: "invalid" };
  }
  if (criteria === null) {
    return { kind: "nothing-found" };
  }
  const loaded = latestData(pages);
  if (loaded === undefined) {
    return { kind: pages.kind === "failed" ? "failed" : "loading" };
  }
  const assignments = loaded.flatMap((page) => page.assignments);
  if (assignments.length === 0) {
    return narrowsAssignments(criteria)
      ? { kind: "nothing-found" }
      : { kind: "empty" };
  }
  const total = loaded.at(-1)?.total ?? assignments.length;
  return {
    kind: "loaded",
    rows: assignments.map(chargenRowOf),
    guesses: guessesOf(assignments),
    total,
    more: moreOf(pages, assignments.length, total),
  };
}
