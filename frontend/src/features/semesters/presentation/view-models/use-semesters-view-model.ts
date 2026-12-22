import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  type PositionEntry,
  type SemesterDetails,
  type SemesterEntry,
  type SemestersFacade,
  semesterEndsBefore,
  semesterOn,
} from "../../domain/public-api/semesters-facade";
import type {
  Choice,
  KnownName,
  SemesterDetailState,
  SemesterDialogState,
  SemesterForm,
  SemesterFilter,
  SemesterItem,
  SemestersState,
} from "../views/semesters-view";
import {
  memberChoicesQuery,
  positionsQuery,
  semesterQuery,
  semestersQuery,
} from "./semester-queries";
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
 * The state and actions of the semester administration: the semesters,
 * the chosen one's period, and who holds which position in it.
 */
export function useSemestersViewModel(facade: SemestersFacade) {
  const [selectedId, setSelectedId] = useState<string>();
  const [dialog, setDialog] = useState<Dialog>({ kind: "none" });
  const [form, setForm] = useState<SemesterForm>(EMPTY_FORM);
  const [newPositionId, setNewPositionId] = useState("");
  const [newMemberId, setNewMemberId] = useState("");
  const change = useChange();
  const [filter, setFilter] = useState<SemesterFilter>({
    period: "all",
    order: "newest",
  });
  const semesters = useQuery(semestersQuery(facade));
  const positions = useQuery(positionsQuery(facade));
  const members = useQuery({
    ...memberChoicesQuery(facade),
    enabled: selectedId !== undefined,
  });
  const semester = useQuery({
    ...semesterQuery(facade, selectedId ?? ""),
    enabled: selectedId !== undefined,
  });
  const today = localToday();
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
    semesters.data ?? [],
    today,
  );

  const open = (next: Dialog): void => {
    setDialog(next);
    change.clearNotice();
  };
  const close = (): void => setDialog({ kind: "none" });

  const state: SemestersState = {
    list: semesters.isPending
      ? { kind: "loading" }
      : semesters.isError
        ? { kind: "failed" }
        : semesters.data.length === 0
          ? { kind: "empty" }
          : {
              kind: "loaded",
              semesters: shownSemesters(semesters.data, filter, today).map(
                (entry) => item(entry, semesters.data, today),
              ),
            },
    filter,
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
    onFilterChange: setFilter,
    onSelect: (id: string) => {
      setSelectedId(id);
      change.clearNotice();
    },
    onCreate: () => {
      setForm(EMPTY_FORM);
      open({ kind: "create" });
    },
    onEdit: () => {
      const entry = semesters.data?.find(
        (candidate) => candidate.id === selectedId,
      );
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

/** Today where the user is, as YYYY-MM-DD. */
function localToday(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function item(
  entry: SemesterEntry,
  semesters: readonly SemesterEntry[],
  today: string,
): SemesterItem {
  const endsBefore = semesterEndsBefore(semesters, entry);
  return {
    ...entry,
    end:
      endsBefore === undefined
        ? { kind: "open" }
        : { kind: "closed", lastDay: dayBefore(endsBefore) },
    isCurrent: semesterOn(semesters, today)?.id === entry.id,
  };
}

/** The day before a day, both YYYY-MM-DD. */
function dayBefore(day: string): string {
  const date = new Date(`${day}T00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

function hasProblem(form: SemesterForm): boolean {
  return [form.nameProblem, form.startsOnProblem].includes("invalid");
}

function detailState(
  selectedId: string | undefined,
  semester: SemesterDetails | "loading" | "failed",
  positions: readonly PositionEntry[],
  semesters: readonly SemesterEntry[],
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
    semester: item(semester.semester, semesters, today),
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

/** The semesters arrive newest first. */
function shownSemesters(
  semesters: readonly SemesterEntry[],
  filter: SemesterFilter,
  today: string,
): SemesterEntry[] {
  const shown = semesters.filter((entry) =>
    inPeriod(semesterEndsBefore(semesters, entry), filter, today),
  );
  return filter.order === "oldest" ? shown.reverse() : shown;
}

function inPeriod(
  endsBefore: string | undefined,
  filter: SemesterFilter,
  today: string,
): boolean {
  const isPast = endsBefore !== undefined && endsBefore <= today;
  switch (filter.period) {
    case "all":
      return true;
    case "upcoming":
      return !isPast;
    case "past":
      return isPast;
  }
}
