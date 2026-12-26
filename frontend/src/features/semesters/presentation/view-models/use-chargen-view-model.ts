import {
  type InfiniteData,
  type UseInfiniteQueryResult,
  useInfiniteQuery,
} from "@tanstack/react-query";
import {
  type QuerySection,
  type QuerySuggestion,
  useQuerySearch,
} from "../../../../core/search-query/public-api/query-search";
import type {
  AssignmentPage,
  SemestersFacade,
} from "../../domain/public-api/semesters-facade";
import type {
  ChargenColumn,
  ChargenState,
  ChargenSuggestion,
  ChargenTableState,
  DischargedSection,
} from "../views/chargen-view";
import type { MoreEntries } from "../views/semesters-view";
import {
  type AssignmentCriteria,
  assignmentCriteriaOf,
  assignmentSortOf,
  chargenRowOf,
  rowIdOf,
  narrowsAssignments,
  typeChoiceOf,
  withAssignmentSort,
  withDischargedChoice,
  withTypeChoice,
  withoutFilters,
} from "./assignment-search";
import { assignmentSearchQuery } from "./semester-queries";
import { guessesOf } from "./semester-search";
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
    // A type the type menu shows is its tag, not text too.
    tagged: (parsed) =>
      typeChoiceOf(parsed) === "charge" || typeChoiceOf(parsed) === "office"
        ? ["type"]
        : [],
    filters: [
      {
        keyword: "discharged",
        offers: "every",
        values: [
          { id: "yes", value: "yes", spellings: ["ja"], label: "" },
          { id: "no", value: "no", spellings: ["nein"], label: "" },
        ],
      },
    ],
  });
  const isInvalid = query.settled.problems.length > 0;
  const criteria = assignmentCriteriaOf(query.settled);
  const pages = useInfiniteQuery({
    ...assignmentSearchQuery(facade, criteria ?? NOTHING),
    enabled: !isInvalid && criteria !== null,
  });
  const typed = query.parsed;
  const sort = assignmentSortOf(typed);
  const hint = query.search.hint;

  const state: ChargenState = {
    search: {
      query: query.search.query,
      marks: query.search.marks,
      hint:
        hint === "none"
          ? { kind: "none" }
          : { kind: hint, href: address.globalSearchHref(query.text) },
    },
    suggestions: query.search.suggestions.map(suggestionOf),
    type: typeChoiceOf(typed),
    dischargedSections: query.sections.map((section) =>
      dischargedSection(section, (answers) => {
        // Only Chargen are discharged, so an answer replaces typ:amt.
        const [only] = answers;
        if (answers.length === 2) {
          query.write(withDischargedChoice(typed, "any"));
        } else if (only !== undefined) {
          query.write(withDischargedChoice(typed, only));
        }
      }),
    ),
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
    onQueryChange: query.search.onQueryChange,
    onQueryCommit: query.search.onCommit,
    onTypeChange: (types: readonly ("charge" | "office")[]) => {
      const [only] = types;
      if (types.length === 2) {
        query.write(withTypeChoice(typed.text, "both"));
      } else if (only !== undefined) {
        query.write(withTypeChoice(typed.text, only));
      }
    },
    onFilterReset: () => query.write(withoutFilters(typed.text)),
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

type Answer = "yes" | "no";

function isAnswer(id: string): id is Answer {
  return id === "yes" || id === "no";
}

/**
 * The discharged section with its answers by ID, which the view names,
 * and onChange in place of the adapter's.
 */
function dischargedSection(
  section: QuerySection,
  onChange: (answers: readonly Answer[]) => void,
): DischargedSection {
  return {
    ...section,
    options: section.options.map((option) =>
      isAnswer(option.id)
        ? { id: option.id }
        : { id: "custom", label: option.label },
    ),
    onChange: (ids) => onChange(ids.filter(isAnswer)),
  };
}

function suggestionOf(suggestion: QuerySuggestion<never>): ChargenSuggestion {
  const answer = suggestion.valueId;
  return {
    id: suggestion.id,
    label:
      answer !== undefined && isAnswer(answer)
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
    rows: assignments.map(chargenRowOf),
    guesses: guessesOf(assignments),
    total: loaded.at(-1)?.total ?? assignments.length,
    more: moreOf(pages),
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
