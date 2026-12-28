import {
  type InfiniteData,
  type UseInfiniteQueryResult,
  useInfiniteQuery,
} from "@tanstack/react-query";
import { useState } from "react";
import { hasKeyword } from "../../../../core/search-query/public-api/search-query";
import {
  useQuerySearch,
  withoutDates,
} from "../../../../core/search-query/public-api/query-search";
import { useSearchQuery } from "../../../../core/search-query/public-api/search-query-context";
import type {
  SemesterPage,
  SemestersFacade,
} from "../../domain/public-api/semesters-facade";
import type {
  MoreEntries,
  SemesterForm,
  SemesterListState,
  SemestersState,
} from "../views/semesters-view";
import { semesterSearchQuery } from "./semester-queries";
import {
  narrowsSemesters,
  type SemesterCriteria,
  semesterCriteriaOf,
  guessesOf,
  semesterMatchOf,
  withoutFilters,
} from "./semester-search";
import { useChange } from "./use-change";
import {
  checkedForm,
  EMPTY_FORM,
  hasProblem,
  semesterItem,
} from "./use-semester-record-view-model";

type Dialog = { readonly kind: "none" } | { readonly kind: "create" };

/**
 * How a change of the query came about: typing, which replaces the
 * address, or a filter control, which adds a history entry (PRD 011,
 * "The query is part of the URL").
 */
export type QueryChange = "typing" | "control";

/**
 * What the semester administration takes from its address: the query
 * and the action that changes it.
 */
export type SemestersAddress = {
  readonly query: string;
  readonly onQueryChange: (query: string, change: QueryChange) => void;
};

/** The periods of the period menu, which zeitraum: names. */
const PERIODS = [
  {
    id: "upcoming",
    value: "laufend",
    spellings: ["upcoming"],
    label: "laufend",
  },
  { id: "past", value: "vergangen", spellings: ["past"], label: "vergangen" },
];

/** The orders of the order menu, newest first, the default. */
const SEMESTER_ORDERS = [
  { id: "start", sort: { field: "start", direction: "desc" } },
] as const;

/**
 * The state and actions of the semester administration: the semesters
 * the query finds, which one is chosen, and the dialog that creates one. The server searches the semesters once typing pauses (PRD 011);
 * the filter menu reads its choice from the query and writes it there.
 */
export function useSemestersViewModel(
  facade: SemestersFacade,
  address: SemestersAddress,
) {
  const [selectedId, setSelectedId] = useState<string>();
  const [dialog, setDialog] = useState<Dialog>({ kind: "none" });
  const [form, setForm] = useState<SemesterForm>(EMPTY_FORM);
  const change = useChange();
  const query = useQuerySearch<never>({
    view: "semesters",
    text: address.query,
    onText: address.onQueryChange,
    filters: [{ keyword: "period", offers: "every", values: PERIODS }],
    // An order the menu shows is its tag, not text.
    tagged: (parsed) => (hasKeyword(parsed, "sort") ? ["sort"] : []),
    dates: ["date", "end"],
  });
  const { today } = useSearchQuery();
  const isInvalid = query.settled.problems.length > 0;
  const criteria = semesterCriteriaOf(query.settled);
  const pages = useInfiniteQuery({
    ...semesterSearchQuery(facade, criteria),
    enabled: !isInvalid,
  });
  const open = (next: Dialog): void => {
    setDialog(next);
    change.clearNotice();
  };
  const close = (): void => setDialog({ kind: "none" });

  const typed = query.parsed;

  const state: SemestersState = {
    search: {
      query: query.search.query,
      marks: query.search.marks,
      problems: query.search.problems,
      completions: query.search.completions,
    },
    list: listState(isInvalid, criteria, pages, today),
    filter: {
      periodSections: query.sections,
      dateSections: query.dateSections,
      orderSection: query.sortSection(SEMESTER_ORDERS),
    },
    selectedId,
    dialog: dialog.kind === "create" ? { kind: "create", form } : dialog,
    notice: change.notice,
    toast: change.toast,
    busy: change.busy,
  };

  return {
    state,
    onQueryChange: query.search.onQueryChange,
    onFilterReset: () =>
      query.write(withoutDates(withoutFilters(typed.text), ["date", "end"])),
    onLoadMore: () => {
      void pages.fetchNextPage();
    },
    onSelect: (id: string) => {
      setSelectedId(id);
      change.clearNotice();
    },
    onDetailClose: () => setSelectedId(undefined),
    onCreate: () => {
      setForm(EMPTY_FORM);
      open({ kind: "create" });
    },
    onDisplayNameChange: (displayName: string) =>
      setForm({ ...form, displayName, nameProblem: "none" }),
    onStartsOnChange: (startsOn: string) =>
      setForm({ ...form, startsOn, startsOnProblem: "none" }),
    onDialogSubmit: () => {
      const checked = checkedForm(form);
      if (hasProblem(checked)) {
        setForm(checked);
        return;
      }
      change.run(
        () => facade.saveSemester(null, form.displayName, form.startsOn),
        { toast: "saved", onDone: close },
      );
    },
    onDialogClose: close,
  };
}

type SemesterPages = UseInfiniteQueryResult<
  InfiniteData<SemesterPage, number>,
  Error
>;

/**
 * The list for the settled query: invalid while it has problems, empty
 * when there are no semesters at all, nothing found when the query
 * matches none, else the semesters found with their highlights.
 */
function listState(
  isInvalid: boolean,
  criteria: SemesterCriteria,
  pages: SemesterPages,
  today: string,
): SemesterListState {
  if (isInvalid) {
    return { kind: "invalid" };
  }
  if (pages.isPending) {
    return { kind: "loading" };
  }
  if (pages.isError && pages.data === undefined) {
    return { kind: "failed" };
  }
  const semesters = (pages.data?.pages ?? []).flatMap((page) => page.semesters);
  if (semesters.length === 0) {
    return narrowsSemesters(criteria)
      ? { kind: "nothing-found" }
      : { kind: "empty" };
  }
  return {
    kind: "loaded",
    semesters: semesters.map((entry) => ({
      ...semesterItem(entry, today),
      ...semesterMatchOf(entry),
    })),
    guesses: guessesOf(semesters),
    more: moreOf(pages),
  };
}

function moreOf(pages: SemesterPages): MoreEntries {
  if (pages.isFetchNextPageError) {
    return "failed";
  }
  if (pages.isFetchingNextPage) {
    return "loading";
  }
  return pages.hasNextPage ? "available" : "none";
}
