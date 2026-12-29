import { usePageFilters } from "../../../../core/search-query/public-api/page-filters";
import { useState } from "react";
import {
  latestData,
  type ReadState,
} from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  PositionEntry,
  SemestersFacade,
} from "../../domain/public-api/semesters-facade";
import type {
  PositionDialogState,
  PositionForm,
  PositionFilter,
  PositionsState,
} from "../views/positions-view";
import {
  DEFAULT_POSITION_FILTER,
  POSITION_KINDS,
  POSITION_STATES,
} from "../views/positions-view";
import { positionsRead } from "./semester-queries";
import { useChange } from "./use-change";

/**
 * Gives a copy the permissions of what it copies, and says whether that
 * worked; the copy comes second.
 */
export type CopyPermissions = (
  from: string,
  to: string,
) => Promise<{ readonly kind: "done" } | { readonly kind: "failed" }>;

type Dialog = "none" | "create" | "duplicate" | "rename" | "delete";

const EMPTY_FORM: PositionForm = {
  displayName: "",
  abbreviation: "",
  kind: "charge",
  nameProblem: "none",
  abbreviationProblem: "none",
};

/**
 * The state and actions of the position administration. With
 * copyPermissions, a duplicate also gets the permissions of the position
 * it copies; the copy's ID comes second.
 */
export function usePositionsViewModel(
  facade: SemestersFacade,
  copyPermissions?: CopyPermissions,
) {
  const [selectedId, setSelectedId] = useState<string>();
  const [dialog, setDialog] = useState<Dialog>("none");
  const [form, setForm] = useState<PositionForm>(EMPTY_FORM);
  const filters = usePageFilters([
    { kind: "multi", id: "kind", options: POSITION_KINDS },
    {
      kind: "multi",
      id: "state",
      options: POSITION_STATES,
      defaultIds: DEFAULT_POSITION_FILTER.states,
    },
  ]);
  const filter: PositionFilter = {
    kinds: POSITION_KINDS.filter((kind) =>
      filters.selected("kind").includes(kind),
    ),
    states: POSITION_STATES.filter((state) =>
      filters.selected("state").includes(state),
    ),
  };
  const isFiltered =
    filter.kinds.length !== DEFAULT_POSITION_FILTER.kinds.length ||
    filter.states.join() !== DEFAULT_POSITION_FILTER.states.join();
  const change = useChange();
  const cache = useReadCache();
  const positions = useRead(positionsRead(facade));
  const known = latestData(positions) ?? [];
  const selected = known.find((position) => position.id === selectedId);

  const open = (next: Dialog, nextForm: PositionForm): void => {
    setDialog(next);
    setForm(nextForm);
    change.clearNotice();
  };
  const close = (): void => setDialog("none");
  const selectedForm = (): PositionForm => ({
    ...EMPTY_FORM,
    displayName: selected?.displayName ?? "",
    abbreviation: selected?.abbreviation ?? "",
    kind: selected?.isCharge === false ? "office" : "charge",
  });

  const state: PositionsState = {
    list: listState(positions, filter),
    filterSections: filters.sections,
    selectedId,
    detail:
      selected === undefined
        ? { kind: "none" }
        : {
            kind: "existing",
            displayName: selected.displayName,
            abbreviation: selected.abbreviation,
            isCharge: selected.isCharge,
            isArchived: selected.isArchived,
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
    onDetailClose: () => {
      setSelectedId(undefined);
      change.clearNotice();
    },
    onCreate: () => open("create", EMPTY_FORM),
    onDuplicate: (displayName: string) =>
      open("duplicate", { ...selectedForm(), displayName }),
    onRename: () => open("rename", selectedForm()),
    onDelete: () => open("delete", form),
    onFilterReset: filters.reset,
    onArchive: () => {
      if (selected !== undefined) {
        const isArchived = !selected.isArchived;
        change.run(() => facade.archivePosition(selected.id, isArchived), {
          toast: isArchived ? "archived" : "restored",
        });
      }
    },
    onDisplayNameChange: (displayName: string) =>
      setForm({ ...form, displayName, nameProblem: "none" }),
    onAbbreviationChange: (abbreviation: string) =>
      setForm({ ...form, abbreviation, abbreviationProblem: "none" }),
    onChargeChange: (isCharge: boolean) =>
      setForm({
        ...form,
        kind: isCharge ? "charge" : "office",
        abbreviationProblem: "none",
      }),
    onMove: isFiltered
      ? undefined
      : (id: string, toIndex: number) => {
          // Archived positions take no part in the order.
          const list = known.filter((position) => !position.isArchived);
          const moved = list.find((position) => position.id === id);
          if (moved === undefined) {
            return;
          }
          const order = list.filter((position) => position.id !== id);
          order.splice(toIndex, 0, moved);
          // Shown at once; the reload after the change confirms it.
          cache.set(positionsRead(facade), order);
          change.run(() =>
            facade.reorderPositions(order.map((position) => position.id)),
          );
        },
    onDialogSubmit: () => {
      switch (dialog) {
        case "none":
          return;
        case "create":
        case "rename": {
          const problems = formProblems(form);
          if (problems !== null) {
            setForm({ ...form, ...problems });
            return;
          }
          change.run(
            () =>
              facade.savePosition(
                dialog === "rename" ? (selectedId ?? null) : null,
                form.displayName,
                // An Amt has no Kürzel, so leaving the Charge clears it.
                form.kind === "charge" ? form.abbreviation : "",
                form.kind === "charge",
              ),
            { toast: "saved", onDone: close },
          );
          return;
        }
        case "duplicate": {
          const sourceId = selectedId;
          if (form.displayName.trim() === "") {
            setForm({ ...form, nameProblem: "invalid" });
            return;
          }
          let copyId: string | undefined;
          change.run(
            async () => {
              const saved = await facade.savePosition(
                null,
                form.displayName,
                form.abbreviation,
                form.kind === "charge",
              );
              if (saved.kind !== "done") {
                return saved;
              }
              copyId = saved.id;
              const copied =
                sourceId === undefined
                  ? undefined
                  : await copyPermissions?.(sourceId, saved.id);
              return copied ?? saved;
            },
            {
              toast: "saved",
              onDone: () => setSelectedId(copyId),
              // The copy may exist even when copying its permissions
              // failed; submitting again would create a second one.
              onEnd: close,
            },
          );
          return;
        }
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

function listState(
  positions: ReadState<readonly PositionEntry[]>,
  filter: PositionFilter,
): PositionsState["list"] {
  switch (positions.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return positions.data.length === 0
        ? { kind: "empty" }
        : {
            kind: "loaded",
            positions: positions.data.filter((position) =>
              matches(position, filter),
            ),
          };
  }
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
    case "duplicate":
    case "rename":
      return { kind: dialog, form };
    case "delete":
      return { kind: "delete", name };
  }
}

/**
 * What keeps the form from being saved: a missing name, or a Charge
 * without Kürzel; null when it can be saved.
 */
function formProblems(
  form: PositionForm,
): Pick<PositionForm, "nameProblem" | "abbreviationProblem"> | null {
  const nameProblem = form.displayName.trim() === "" ? "invalid" : "none";
  const abbreviationProblem =
    form.kind === "charge" && form.abbreviation.trim() === ""
      ? "invalid"
      : "none";
  return nameProblem === "none" && abbreviationProblem === "none"
    ? null
    : { nameProblem, abbreviationProblem };
}

function matches(
  position: { readonly isCharge: boolean; readonly isArchived: boolean },
  filter: PositionFilter,
): boolean {
  return (
    filter.kinds.includes(position.isCharge ? "charge" : "office") &&
    filter.states.includes(position.isArchived ? "archived" : "active")
  );
}
