import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type {
  PositionEntry,
  SemesterDetails,
  SemestersFacade,
} from "../../domain/public-api/semesters-facade";
import type {
  Choice,
  SemesterDetailState,
  SemesterForm,
  SemestersState,
} from "../views/semesters-view";
import {
  memberChoicesQuery,
  positionsQuery,
  semesterQuery,
  semestersQuery,
} from "./semester-queries";
import { useChange } from "./use-change";

type Selection =
  | { readonly kind: "none" }
  | { readonly kind: "new" }
  | { readonly kind: "existing"; readonly id: string };

const EMPTY_FORM: SemesterForm = {
  displayName: "",
  startsOn: "",
  endsOn: "",
  nameProblem: "none",
  startsOnProblem: "none",
  endsOnProblem: "none",
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Separates position and member in the ID of an assignment entry. */
const SEPARATOR = "|";

/**
 * The state and actions of the semester administration: the semesters,
 * the chosen one's dates, and who holds which position in it.
 */
export function useSemestersViewModel(facade: SemestersFacade) {
  const [selection, setSelection] = useState<Selection>({ kind: "none" });
  const [form, setForm] = useState<SemesterForm>(EMPTY_FORM);
  const [newPositionId, setNewPositionId] = useState("");
  const [newMemberId, setNewMemberId] = useState("");
  const change = useChange();
  const semesters = useQuery(semestersQuery(facade));
  const positions = useQuery(positionsQuery(facade));
  const selectedId = selection.kind === "existing" ? selection.id : undefined;
  const members = useQuery({
    ...memberChoicesQuery(facade),
    enabled: selectedId !== undefined,
  });
  const semester = useQuery({
    ...semesterQuery(facade, selectedId ?? ""),
    enabled: selectedId !== undefined,
  });
  const positionList = positions.data ?? [];
  const memberOptions: readonly Choice[] = (members.data ?? []).map(
    (member) => ({ value: member.id, label: member.name }),
  );
  const positionId =
    newPositionId === "" ? (positionList[0]?.id ?? "") : newPositionId;
  const memberId =
    newMemberId === "" ? (memberOptions[0]?.value ?? "") : newMemberId;

  const select = (next: Selection, nextForm: SemesterForm): void => {
    setSelection(next);
    setForm(nextForm);
    change.clearNotice();
  };

  const state: SemestersState = {
    list: semesters.isPending
      ? { kind: "loading" }
      : semesters.isError
        ? { kind: "failed" }
        : { kind: "loaded", semesters: semesters.data },
    selectedId,
    detail: detailState(
      selection,
      form,
      semester.isPending
        ? "loading"
        : semester.isError
          ? "failed"
          : semester.data,
      positionList,
      memberOptions,
      positionId,
      memberId,
    ),
    notice: change.notice,
    busy: change.busy,
  };

  return {
    state,
    onSelect: (id: string) => {
      const entry = semesters.data?.find((candidate) => candidate.id === id);
      select(
        { kind: "existing", id },
        {
          ...EMPTY_FORM,
          displayName: entry?.displayName ?? "",
          startsOn: entry?.startsOn ?? "",
          endsOn: entry?.endsOn ?? "",
        },
      );
    },
    onCreate: () => select({ kind: "new" }, EMPTY_FORM),
    onDisplayNameChange: (displayName: string) =>
      setForm({ ...form, displayName, nameProblem: "none" }),
    onStartsOnChange: (startsOn: string) =>
      setForm({ ...form, startsOn, startsOnProblem: "none" }),
    onEndsOnChange: (endsOn: string) =>
      setForm({ ...form, endsOn, endsOnProblem: "none" }),
    onSave: () => {
      const checked: SemesterForm = {
        ...form,
        nameProblem: form.displayName.trim() === "" ? "invalid" : "none",
        startsOnProblem: DATE.test(form.startsOn) ? "none" : "invalid",
        endsOnProblem: DATE.test(form.endsOn) ? "none" : "invalid",
      };
      if (hasProblem(checked)) {
        setForm(checked);
        return;
      }
      change.run(
        () =>
          facade.saveSemester(
            selectedId ?? null,
            form.displayName,
            form.startsOn,
            form.endsOn,
          ),
        () => {
          if (selection.kind === "new") {
            setSelection({ kind: "none" });
          }
        },
      );
    },
    onDelete: () => {
      if (selectedId !== undefined) {
        change.run(
          () => facade.deleteSemester(selectedId),
          () => setSelection({ kind: "none" }),
        );
      }
    },
    onNewPositionChange: setNewPositionId,
    onNewMemberChange: setNewMemberId,
    onAddAssignment: () => {
      if (selectedId !== undefined && positionId !== "" && memberId !== "") {
        change.run(() =>
          facade.addAssignment(selectedId, positionId, memberId),
        );
      }
    },
    onRemoveAssignment: (assignmentId: string) => {
      const [position = "", member = ""] = assignmentId.split(SEPARATOR);
      if (selectedId !== undefined) {
        change.run(() => facade.removeAssignment(selectedId, position, member));
      }
    },
  };
}

function hasProblem(form: SemesterForm): boolean {
  return [form.nameProblem, form.startsOnProblem, form.endsOnProblem].includes(
    "invalid",
  );
}

function detailState(
  selection: Selection,
  form: SemesterForm,
  semester: SemesterDetails | "loading" | "failed",
  positions: readonly PositionEntry[],
  memberOptions: readonly Choice[],
  newPositionId: string,
  newMemberId: string,
): SemesterDetailState {
  switch (selection.kind) {
    case "none":
      return { kind: "none" };
    case "new":
      return { kind: "new", form };
    case "existing":
      if (semester === "loading" || semester === "failed") {
        return { kind: semester };
      }
      return {
        kind: "existing",
        title: semester.semester.displayName,
        form,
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
          };
        }),
        positionOptions: positions.map((position) => ({
          value: position.id,
          label: position.displayName,
        })),
        memberOptions,
        newPositionId,
        newMemberId,
      };
  }
}
