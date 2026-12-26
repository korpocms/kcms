import {
  type InfiniteData,
  type UseInfiniteQueryResult,
  useInfiniteQuery,
  useQuery,
} from "@tanstack/react-query";
import { useState } from "react";
import {
  hasKeyword,
  withSort,
} from "../../../../core/search-query/public-api/search-query";
import { useQuerySearch } from "../../../../core/search-query/public-api/query-search";
import { useSearchQuery } from "../../../../core/search-query/public-api/search-query-context";
import type {
  PositionEntry,
  SemesterDetails,
  SemesterEntry,
  SemesterPage,
  SemestersFacade,
} from "../../domain/public-api/semesters-facade";
import type {
  Choice,
  KnownName,
  MoreEntries,
  SemesterDetailState,
  SemesterDialogState,
  SemesterForm,
  SemesterItem,
  SemesterListState,
  SemestersState,
} from "../views/semesters-view";
import {
  memberChoicesQuery,
  positionsQuery,
  semesterQuery,
  semesterSearchQuery,
} from "./semester-queries";
import {
  narrowsSemesters,
  orderChoiceOf,
  END_KEYWORDS,
  periodChoiceOf,
  type SemesterCriteria,
  semesterCriteriaOf,
  guessesOf,
  semesterMatchOf,
  withOrderChoice,
  withPeriodChoice,
  withoutFilters,
} from "./semester-search";
import { useChange } from "./use-change";

type Dialog =
  | { readonly kind: "none" }
  | { readonly kind: "create" }
  | { readonly kind: "edit" }
  | { readonly kind: "assign" }
  | { readonly kind: "delete" }
  | { readonly kind: "remove"; readonly assignmentId: string };

const EMPTY_FORM: SemesterForm = {
  displayName: "",
  startsOn: "",
  nameProblem: "none",
  startsOnProblem: "none",
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Separates position and member in the ID of an assignment entry. */
const SEPARATOR = "|";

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

/**
 * The state and actions of the semester administration: the semesters
 * the query finds, the chosen one's period, and who holds which position
 * in it. The server searches the semesters once typing pauses (PRD 011);
 * the filter menu reads its choice from the query and writes it there.
 */
export function useSemestersViewModel(
  facade: SemestersFacade,
  address: SemestersAddress,
) {
  const [selectedId, setSelectedId] = useState<string>();
  const [dialog, setDialog] = useState<Dialog>({ kind: "none" });
  const [form, setForm] = useState<SemesterForm>(EMPTY_FORM);
  const [newPositionId, setNewPositionId] = useState("");
  const [newMemberId, setNewMemberId] = useState("");
  const change = useChange();
  // The page has no filter keyword: its period and order are dates and
  // sort:, which stay text.
  const query = useQuerySearch<never>({
    view: "semesters",
    text: address.query,
    onText: address.onQueryChange,
    filters: [],
    // An end filter or order the menu shows is its tag, not text too.
    tagged: (parsed) => [
      ...(periodChoiceOf(parsed) === "upcoming" ||
      periodChoiceOf(parsed) === "past"
        ? END_KEYWORDS
        : []),
      ...(hasKeyword(parsed, "sort") ? (["sort"] as const) : []),
    ],
  });
  const { today } = useSearchQuery();
  const isInvalid = query.settled.problems.length > 0;
  const criteria = semesterCriteriaOf(query.settled);
  const pages = useInfiniteQuery({
    ...semesterSearchQuery(facade, criteria),
    enabled: !isInvalid,
  });
  const positions = useQuery(positionsQuery(facade));
  const members = useQuery({
    ...memberChoicesQuery(facade),
    enabled: selectedId !== undefined,
  });
  const semester = useQuery({
    ...semesterQuery(facade, selectedId ?? ""),
    enabled: selectedId !== undefined,
  });
  const positionList = positions.data ?? [];
  const positionOptions: readonly Choice[] = positionList
    .filter((position) => !position.isArchived)
    .map((position) => ({ value: position.id, label: position.displayName }));
  const memberOptions: readonly Choice[] = (members.data ?? []).map(
    (member) => ({ value: member.id, label: member.name }),
  );
  const positionId =
    newPositionId === "" ? (positionOptions[0]?.value ?? "") : newPositionId;
  const memberId =
    newMemberId === "" ? (memberOptions[0]?.value ?? "") : newMemberId;
  const detail = detailState(
    selectedId,
    semester.isPending
      ? "loading"
      : semester.isError
        ? "failed"
        : semester.data,
    positionList,
    today,
  );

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
      period: periodChoiceOf(typed),
      order: orderChoiceOf(typed),
      isOrderSet: hasKeyword(typed, "sort"),
    },
    selectedId,
    detail,
    dialog: dialogState(dialog, form, detail, {
      kind: "assign",
      positionOptions,
      memberOptions,
      positionId,
      memberId,
    }),
    notice: change.notice,
    toast: change.toast,
    busy: change.busy,
  };

  const save = (): void => {
    const checked: SemesterForm = {
      ...form,
      nameProblem: form.displayName.trim() === "" ? "invalid" : "none",
      startsOnProblem: DATE.test(form.startsOn) ? "none" : "invalid",
    };
    if (hasProblem(checked)) {
      setForm(checked);
      return;
    }
    change.run(
      () =>
        facade.saveSemester(
          dialog.kind === "edit" ? (selectedId ?? null) : null,
          form.displayName,
          form.startsOn,
        ),
      { toast: "saved", onDone: close },
    );
  };

  return {
    state,
    onQueryChange: query.search.onQueryChange,
    onPeriodChange: (periods: readonly ("upcoming" | "past")[]) => {
      const [only] = periods;
      if (periods.length === 2) {
        query.write(withPeriodChoice(typed.text, "all"));
      } else if (only !== undefined) {
        query.write(withPeriodChoice(typed.text, only));
      }
    },
    onOrderChange: (order: "newest" | "oldest") =>
      query.write(withOrderChoice(typed.text, order)),
    onOrderUnset: () => query.write(withSort(typed.text, null)),
    onFilterReset: () => query.write(withoutFilters(typed.text)),
    onLoadMore: () => {
      void pages.fetchNextPage();
    },
    onSelect: (id: string) => {
      setSelectedId(id);
      change.clearNotice();
    },
    onDetailClose: () => {
      setSelectedId(undefined);
      change.clearNotice();
    },
    onCreate: () => {
      setForm(EMPTY_FORM);
      open({ kind: "create" });
    },
    onEdit: () => {
      const entry = semester.data?.semester;
      setForm({
        ...EMPTY_FORM,
        displayName: entry?.displayName ?? "",
        startsOn: entry?.startsOn ?? "",
      });
      open({ kind: "edit" });
    },
    onDelete: () => open({ kind: "delete" }),
    onAssign: () => open({ kind: "assign" }),
    onRemoveAssignment: (assignmentId: string) =>
      open({ kind: "remove", assignmentId }),
    onDischarge: (assignmentId: string, isDischarged: boolean) => {
      const [position = "", member = ""] = assignmentId.split(SEPARATOR);
      change.clearNotice();
      change.run(
        () =>
          facade.discharge(selectedId ?? "", position, member, isDischarged),
        { toast: "saved" },
      );
    },
    onDisplayNameChange: (displayName: string) =>
      setForm({ ...form, displayName, nameProblem: "none" }),
    onStartsOnChange: (startsOn: string) =>
      setForm({ ...form, startsOn, startsOnProblem: "none" }),
    onPositionChange: setNewPositionId,
    onMemberChange: setNewMemberId,
    onDialogSubmit: () => {
      if (selectedId === undefined && dialog.kind !== "create") {
        return;
      }
      const id = selectedId ?? "";
      switch (dialog.kind) {
        case "none":
          return;
        case "create":
        case "edit":
          save();
          return;
        case "assign":
          if (positionId !== "" && memberId !== "") {
            change.run(() => facade.addAssignment(id, positionId, memberId), {
              toast: "saved",
              onDone: close,
            });
          }
          return;
        case "delete":
          change.run(() => facade.deleteSemester(id), {
            toast: "deleted",
            onDone: () => setSelectedId(undefined),
            onEnd: close,
          });
          return;
        case "remove": {
          const [position = "", member = ""] =
            dialog.assignmentId.split(SEPARATOR);
          change.run(() => facade.removeAssignment(id, position, member), {
            toast: "removed",
            onEnd: close,
          });
          return;
        }
      }
    },
    onDialogClose: close,
  };
}

function item(entry: SemesterEntry, today: string): SemesterItem {
  return {
    id: entry.id,
    displayName: entry.displayName,
    startsOn: entry.startsOn,
    end:
      entry.endsOn === null
        ? { kind: "open" }
        : { kind: "day", day: entry.endsOn },
    isCurrent: entry.startsOn <= today && !hasEnded(entry, today),
  };
}

function hasProblem(form: SemesterForm): boolean {
  return [form.nameProblem, form.startsOnProblem].includes("invalid");
}

/** Whether the semester ended before today; the newest one never ends. */
function hasEnded(entry: SemesterEntry, today: string): boolean {
  return entry.endsOn !== null && entry.endsOn < today;
}

function detailState(
  selectedId: string | undefined,
  semester: SemesterDetails | "loading" | "failed",
  positions: readonly PositionEntry[],
  today: string,
): SemesterDetailState {
  if (selectedId === undefined) {
    return { kind: "none" };
  }
  if (semester === "loading" || semester === "failed") {
    return { kind: semester };
  }
  return {
    kind: "existing",
    semester: item(semester.semester, today),
    assignments: semester.assignments.map((assignment) => {
      const position = positions.find(
        (candidate) => candidate.id === assignment.positionId,
      );
      return {
        id: `${assignment.positionId}${SEPARATOR}${assignment.memberId}`,
        position:
          position === undefined
            ? { kind: "unknown" }
            : { kind: "known", name: position.displayName },
        member:
          assignment.memberName === ""
            ? { kind: "unknown" }
            : { kind: "known", name: assignment.memberName },
        charge:
          position?.isCharge !== true
            ? "none"
            : assignment.isDischarged
              ? "discharged"
              : "pending",
        canDischarge: assignment.canDischarge,
      };
    }),
  };
}

function dialogState(
  dialog: Dialog,
  form: SemesterForm,
  detail: SemesterDetailState,
  assign: SemesterDialogState,
): SemesterDialogState {
  switch (dialog.kind) {
    case "none":
      return { kind: "none" };
    case "assign":
      return assign;
    case "create":
    case "edit":
      return { kind: dialog.kind, form };
    case "delete":
      return {
        kind: "delete",
        name: detail.kind === "existing" ? detail.semester.displayName : "",
      };
    case "remove": {
      const unknown: KnownName = { kind: "unknown" };
      const assignment =
        detail.kind === "existing"
          ? detail.assignments.find(
              (candidate) => candidate.id === dialog.assignmentId,
            )
          : undefined;
      return {
        kind: "remove",
        position: assignment?.position ?? unknown,
        member: assignment?.member ?? unknown,
      };
    }
  }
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
      ...item(entry, today),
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
