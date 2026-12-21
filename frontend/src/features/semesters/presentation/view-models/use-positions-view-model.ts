import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { SemestersFacade } from "../../domain/public-api/semesters-facade";
import type {
  PositionDialogState,
  PositionForm,
  PositionsState,
} from "../views/positions-view";
import { positionsQuery } from "./semester-queries";
import { useChange } from "./use-change";

type Dialog = "none" | "create" | "rename" | "delete";

const EMPTY_FORM: PositionForm = {
  displayName: "",
  abbreviation: "",
  kind: "charge",
  nameProblem: "none",
};

/**
 * The state and actions of the position administration.
 */
export function usePositionsViewModel(facade: SemestersFacade) {
  const [selectedId, setSelectedId] = useState<string>();
  const [dialog, setDialog] = useState<Dialog>("none");
  const [form, setForm] = useState<PositionForm>(EMPTY_FORM);
  const change = useChange();
  const queryClient = useQueryClient();
  const positions = useQuery(positionsQuery(facade));
  const selected = positions.data?.find(
    (position) => position.id === selectedId,
  );

  const open = (next: Dialog, nextForm: PositionForm): void => {
    setDialog(next);
    setForm(nextForm);
    change.clearNotice();
  };
  const close = (): void => setDialog("none");

  const state: PositionsState = {
    list: positions.isPending
      ? { kind: "loading" }
      : positions.isError
        ? { kind: "failed" }
        : positions.data.length === 0
          ? { kind: "empty" }
          : { kind: "loaded", positions: positions.data },
    selectedId,
    detail:
      selected === undefined
        ? { kind: "none" }
        : {
            kind: "existing",
            displayName: selected.displayName,
            abbreviation: selected.abbreviation,
            isCharge: selected.isCharge,
          },
    dialog: dialogState(dialog, form, selected?.displayName ?? ""),
    notice: change.notice,
    toast: change.toast,
    busy: change.busy,
  };

  return {
    state,
    onSelect: (id: string) => {
      setSelectedId(id);
      change.clearNotice();
    },
    onCreate: () => open("create", EMPTY_FORM),
    onRename: () =>
      open("rename", {
        ...EMPTY_FORM,
        displayName: selected?.displayName ?? "",
        abbreviation: selected?.abbreviation ?? "",
        kind: selected?.isCharge === false ? "office" : "charge",
      }),
    onDelete: () => open("delete", form),
    onDisplayNameChange: (displayName: string) =>
      setForm({ ...form, displayName, nameProblem: "none" }),
    onAbbreviationChange: (abbreviation: string) =>
      setForm({ ...form, abbreviation }),
    onKindChange: (kind: string) =>
      setForm({ ...form, kind: kind === "office" ? "office" : "charge" }),
    onMove: (id: string, toIndex: number) => {
      const list = positions.data ?? [];
      const moved = list.find((position) => position.id === id);
      if (moved === undefined) {
        return;
      }
      const order = list.filter((position) => position.id !== id);
      order.splice(toIndex, 0, moved);
      // Shown at once; the reload after the change confirms it.
      queryClient.setQueryData(positionsQuery(facade).queryKey, order);
      change.run(() =>
        facade.reorderPositions(order.map((position) => position.id)),
      );
    },
    onDialogSubmit: () => {
      switch (dialog) {
        case "none":
          return;
        case "create":
        case "rename":
          if (form.displayName.trim() === "") {
            setForm({ ...form, nameProblem: "invalid" });
            return;
          }
          change.run(
            () =>
              facade.savePosition(
                dialog === "rename" ? (selectedId ?? null) : null,
                form.displayName,
                form.abbreviation,
                form.kind === "charge",
              ),
            { toast: "saved", onDone: close },
          );
          return;
        case "delete":
          if (selectedId !== undefined) {
            change.run(() => facade.deletePosition(selectedId), {
              toast: "deleted",
              onDone: () => setSelectedId(undefined),
              onEnd: close,
            });
          }
          return;
      }
    },
    onDialogClose: close,
  };
}

function dialogState(
  dialog: Dialog,
  form: PositionForm,
  name: string,
): PositionDialogState {
  switch (dialog) {
    case "none":
      return { kind: "none" };
    case "create":
    case "rename":
      return { kind: dialog, form };
    case "delete":
      return { kind: "delete", name };
  }
}
