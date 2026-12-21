import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { SemestersFacade } from "../../domain/public-api/semesters-facade";
import type { PositionForm, PositionsState } from "../views/positions-view";
import { positionsQuery } from "./semester-queries";
import { useChange } from "./use-change";

type Selection =
  | { readonly kind: "none" }
  | { readonly kind: "new" }
  | { readonly kind: "existing"; readonly id: string };

const EMPTY_FORM: PositionForm = {
  displayName: "",
  nameProblem: "none",
};

/**
 * The state and actions of the position administration.
 */
export function usePositionsViewModel(facade: SemestersFacade) {
  const [selection, setSelection] = useState<Selection>({ kind: "none" });
  const [form, setForm] = useState<PositionForm>(EMPTY_FORM);
  const change = useChange();
  const queryClient = useQueryClient();
  const positions = useQuery(positionsQuery(facade));
  const selectedId = selection.kind === "existing" ? selection.id : undefined;
  const selected = positions.data?.find(
    (position) => position.id === selectedId,
  );

  const select = (next: Selection, nextForm: PositionForm): void => {
    setSelection(next);
    setForm(nextForm);
    change.clearNotice();
  };

  const state: PositionsState = {
    list: positions.isPending
      ? { kind: "loading" }
      : positions.isError
        ? { kind: "failed" }
        : { kind: "loaded", positions: positions.data },
    selectedId,
    detail:
      selection.kind === "none"
        ? { kind: "none" }
        : selection.kind === "new"
          ? { kind: "new", form }
          : { kind: "existing", title: selected?.displayName ?? "", form },
    notice: change.notice,
    busy: change.busy,
  };

  return {
    state,
    onSelect: (id: string) => {
      const position = positions.data?.find((candidate) => candidate.id === id);
      select(
        { kind: "existing", id },
        {
          ...EMPTY_FORM,
          displayName: position?.displayName ?? "",
        },
      );
    },
    onCreate: () => select({ kind: "new" }, EMPTY_FORM),
    onDisplayNameChange: (displayName: string) =>
      setForm({ ...form, displayName, nameProblem: "none" }),
    onSave: () => {
      if (form.displayName.trim() === "") {
        setForm({ ...form, nameProblem: "invalid" });
        return;
      }
      change.run(
        () => facade.savePosition(selectedId ?? null, form.displayName),
        () => {
          if (selection.kind === "new") {
            setSelection({ kind: "none" });
          }
        },
      );
    },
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
    onDelete: () => {
      if (selectedId !== undefined) {
        change.run(
          () => facade.deletePosition(selectedId),
          () => setSelection({ kind: "none" }),
        );
      }
    },
  };
}
