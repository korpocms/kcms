import { useState } from "react";
import {
  latestData,
  type ReadState,
} from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import { useSearchQuery } from "../../../../core/search-query/public-api/search-query-context";
import type {
  PositionEntry,
  SemesterDetails,
  SemesterEntry,
  SemestersFacade,
} from "../../domain/public-api/semesters-facade";
import type {
  SemesterDetailState,
  SemesterRecordDialogState,
  SemesterRecordState,
} from "../views/semester-record-view";
import type {
  Choice,
  KnownName,
  SemesterForm,
  SemesterItem,
} from "../views/semesters-view";
import {
  memberChoicesRead,
  positionsRead,
  semesterRead,
} from "./semester-queries";
import { useChange } from "./use-change";

type Dialog =
  | { readonly kind: "none" }
  | { readonly kind: "edit" }
  | { readonly kind: "assign" }
  | { readonly kind: "delete" }
  | { readonly kind: "remove"; readonly assignmentId: string };

export const EMPTY_FORM: SemesterForm = {
  displayName: "",
  startsOn: "",
  nameProblem: "none",
  startsOnProblem: "none",
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Separates position and member in the ID of an assignment entry. */
const SEPARATOR = "|";

/**
 * The state and actions of a semester's record panel: its period, who
 * holds which position, and the dialogs that change them. Nothing loads
 * while semesterId is undefined and the panel is closed; onClose closes
 * it, also once the semester is deleted.
 */
export function useSemesterRecordViewModel(
  facade: SemestersFacade,
  semesterId: string | undefined,
  onClose: () => void,
) {
  const [shownId, setShownId] = useState(semesterId);
  const [dialog, setDialog] = useState<Dialog>({ kind: "none" });
  const [form, setForm] = useState<SemesterForm>(EMPTY_FORM);
  const [newPositionId, setNewPositionId] = useState("");
  const [newMemberId, setNewMemberId] = useState("");
  const change = useChange();
  // Another semester starts without the notice or dialog of the last one.
  if (shownId !== semesterId) {
    setShownId(semesterId);
    setDialog({ kind: "none" });
    change.clearNotice();
  }
  const { today } = useSearchQuery();
  const isOpen = semesterId !== undefined;
  const positions = useRead(isOpen ? positionsRead(facade) : null);
  const members = useRead(isOpen ? memberChoicesRead(facade) : null);
  const semester = useRead(
    semesterId === undefined ? null : semesterRead(facade, semesterId),
  );
  const positionList = latestData(positions) ?? [];
  const positionOptions: readonly Choice[] = positionList
    .filter((position) => !position.isArchived)
    .map((position) => ({ value: position.id, label: position.displayName }));
  const memberOptions: readonly Choice[] = (latestData(members) ?? []).map(
    (member) => ({ value: member.id, label: member.name }),
  );
  const positionId =
    newPositionId === "" ? (positionOptions[0]?.value ?? "") : newPositionId;
  const memberId =
    newMemberId === "" ? (memberOptions[0]?.value ?? "") : newMemberId;
  const detail = detailState(semester, positionList, today);

  const open = (next: Dialog): void => {
    setDialog(next);
    change.clearNotice();
  };
  const close = (): void => setDialog({ kind: "none" });

  const state: SemesterRecordState = {
    selectedId: semesterId,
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

  return {
    state,
    onClose: () => {
      change.clearNotice();
      onClose();
    },
    onEdit: () => {
      const entry = latestData(semester)?.semester;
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
    onDischarge: (assignmentId: string, isDischarged: boolean | null) => {
      const [position = "", member = ""] = assignmentId.split(SEPARATOR);
      change.clearNotice();
      change.run(
        () =>
          facade.discharge(semesterId ?? "", position, member, isDischarged),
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
      if (semesterId === undefined) {
        return;
      }
      switch (dialog.kind) {
        case "none":
          return;
        case "edit": {
          const checked = checkedForm(form);
          if (hasProblem(checked)) {
            setForm(checked);
            return;
          }
          change.run(
            () =>
              facade.saveSemester(semesterId, form.displayName, form.startsOn),
            { toast: "saved", onDone: close },
          );
          return;
        }
        case "assign":
          if (positionId !== "" && memberId !== "") {
            change.run(
              () => facade.addAssignment(semesterId, positionId, memberId),
              { toast: "saved", onDone: close },
            );
          }
          return;
        case "delete":
          change.run(() => facade.deleteSemester(semesterId), {
            toast: "deleted",
            onDone: onClose,
            onEnd: close,
          });
          return;
        case "remove": {
          const [position = "", member = ""] =
            dialog.assignmentId.split(SEPARATOR);
          change.run(
            () => facade.removeAssignment(semesterId, position, member),
            { toast: "removed", onEnd: close },
          );
          return;
        }
      }
    },
    onDialogClose: close,
  };
}

/** The form with the problems of its fields marked. */
export function checkedForm(form: SemesterForm): SemesterForm {
  return {
    ...form,
    nameProblem: form.displayName.trim() === "" ? "invalid" : "none",
    startsOnProblem: DATE.test(form.startsOn) ? "none" : "invalid",
  };
}

export function hasProblem(form: SemesterForm): boolean {
  return [form.nameProblem, form.startsOnProblem].includes("invalid");
}

/** A semester as the list and the record show it. */
export function semesterItem(
  entry: SemesterEntry,
  today: string,
): SemesterItem {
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

/** Whether the semester ended before today; the newest one never ends. */
function hasEnded(entry: SemesterEntry, today: string): boolean {
  return entry.endsOn !== null && entry.endsOn < today;
}

/** The record of the semester read; none while the panel is closed. */
function detailState(
  semester: ReadState<SemesterDetails>,
  positions: readonly PositionEntry[],
  today: string,
): SemesterDetailState {
  switch (semester.kind) {
    case "idle":
      return { kind: "none" };
    case "loading":
    case "failed":
      return { kind: semester.kind };
    case "loaded":
      return existing(semester.data, positions, today);
  }
}

function existing(
  semester: SemesterDetails,
  positions: readonly PositionEntry[],
  today: string,
): SemesterDetailState {
  return {
    kind: "existing",
    semester: semesterItem(semester.semester, today),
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
            : dischargeOf(assignment.isDischarged),
        canDischarge: assignment.canDischarge,
      };
    }),
  };
}

function dialogState(
  dialog: Dialog,
  form: SemesterForm,
  detail: SemesterDetailState,
  assign: SemesterRecordDialogState,
): SemesterRecordDialogState {
  switch (dialog.kind) {
    case "none":
      return { kind: "none" };
    case "assign":
      return assign;
    case "edit":
      return { kind: "edit", form };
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

function dischargeOf(
  isDischarged: boolean | null,
): "open" | "discharged" | "not-discharged" {
  switch (isDischarged) {
    case null:
      return "open";
    case true:
      return "discharged";
    case false:
      return "not-discharged";
  }
}
