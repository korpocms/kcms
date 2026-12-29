import { useState } from "react";
import {
  latestData,
  type ReadState,
} from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  MembersFacade,
  MembershipStatus,
} from "../../domain/public-api/members-facade";
import type { StatusesState, StatusForm } from "../views/statuses-view";
import { statusesRead } from "./member-queries";
import { useChange } from "./use-change";

/**
 * The popup being edited: none, a new status, a copy of the chosen one,
 * the chosen one, or the question before deleting it.
 */
type Dialog =
  | { readonly kind: "none" }
  | {
      readonly kind: "create" | "duplicate" | "edit";
      readonly form: StatusForm;
    }
  | { readonly kind: "delete" };

const NO_DIALOG: Dialog = { kind: "none" };

const EMPTY_FORM: StatusForm = {
  displayName: "",
  nameProblem: "none",
};

/** How copying the permissions of a status ended. */
export type CopyOutcome =
  | { readonly kind: "done" }
  | { readonly kind: "failed" };

/**
 * The state and actions of the status administration. With
 * copyPermissions, a duplicate also gets the permissions of the status it
 * copies; the copy's ID comes second.
 */
export function useStatusesViewModel(
  facade: MembersFacade,
  copyPermissions?: (fromId: string, toId: string) => Promise<CopyOutcome>,
) {
  const [selectedId, setSelectedId] = useState<string>();
  const [dialog, setDialog] = useState<Dialog>(NO_DIALOG);
  const change = useChange();
  const cache = useReadCache();
  const statuses = useRead(statusesRead(facade));
  const selected = latestData(statuses)?.find(
    (status) => status.id === selectedId,
  );

  const open = (next: Dialog): void => {
    change.clearNotice();
    setDialog(next);
  };
  const close = (): void => setDialog(NO_DIALOG);
  const selectedForm = (): StatusForm => ({
    ...EMPTY_FORM,
    displayName: selected?.displayName ?? "",
  });
  const setForm = (update: (form: StatusForm) => StatusForm): void => {
    if (dialog.kind !== "none" && dialog.kind !== "delete") {
      setDialog({ ...dialog, form: update(dialog.form) });
    }
  };

  const duplicate = (form: StatusForm): void => {
    const sourceId = selectedId;
    let copyId: string | undefined;
    change.run(
      async () => {
        const saved = await facade.saveStatus(null, form.displayName);
        if (saved.kind !== "done") {
          return saved;
        }
        copyId = saved.id;
        return sourceId === undefined || copyPermissions === undefined
          ? saved
          : copyPermissions(sourceId, saved.id);
      },
      {
        onDone: () => setSelectedId(copyId),
        // The copy may exist even when copying its permissions failed;
        // submitting again would create a second one.
        onEnd: close,
      },
    );
  };

  const state: StatusesState = {
    list: listState(statuses),
    selectedId,
    detail:
      selected === undefined
        ? { kind: "none" }
        : {
            kind: "existing",
            displayName: selected.displayName,
          },
    dialog:
      dialog.kind === "delete"
        ? { kind: "delete", name: selected?.displayName ?? "" }
        : dialog,
    notice: change.notice,
    toast: change.toast,
    busy: change.busy,
  };

  return {
    state,
    onSelect: (id: string) => {
      close();
      change.clearNotice();
      setSelectedId(id);
    },
    onDetailClose: () => {
      change.clearNotice();
      setSelectedId(undefined);
    },
    onCreate: () => open({ kind: "create", form: EMPTY_FORM }),
    onDuplicate: (displayName: string) =>
      open({ kind: "duplicate", form: { ...selectedForm(), displayName } }),
    onEdit: () => open({ kind: "edit", form: selectedForm() }),
    onDelete: () => open({ kind: "delete" }),
    onDisplayNameChange: (displayName: string) =>
      setForm((form) => ({ ...form, displayName, nameProblem: "none" })),
    onDialogSubmit: () => {
      switch (dialog.kind) {
        case "none":
          return;
        case "delete":
          if (selectedId !== undefined) {
            change.run(() => facade.deleteStatus(selectedId), {
              onDone: () => setSelectedId(undefined),
              onEnd: close,
              toast: "deleted",
            });
          }
          return;
        case "create":
        case "duplicate":
        case "edit": {
          const form = dialog.form;
          if (form.displayName.trim() === "") {
            setDialog({ ...dialog, form: { ...form, nameProblem: "invalid" } });
            return;
          }
          if (dialog.kind === "duplicate") {
            duplicate(form);
            return;
          }
          change.run(
            () =>
              facade.saveStatus(
                dialog.kind === "edit" ? (selectedId ?? null) : null,
                form.displayName,
              ),
            { onDone: close },
          );
          return;
        }
      }
    },
    onDialogClose: close,
    onMove: (id: string, toIndex: number) => {
      const list = latestData(statuses) ?? [];
      const moved = list.find((status) => status.id === id);
      if (moved === undefined) {
        return;
      }
      const order = list.filter((status) => status.id !== id);
      order.splice(toIndex, 0, moved);
      // Shown at once; the reload after the change confirms it.
      cache.set(statusesRead(facade), order);
      change.run(() =>
        facade.reorderStatuses(order.map((status) => status.id)),
      );
    },
  };
}

function listState(
  statuses: ReadState<readonly MembershipStatus[]>,
): StatusesState["list"] {
  switch (statuses.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return statuses.data.length === 0
        ? { kind: "empty" }
        : { kind: "loaded", statuses: statuses.data };
  }
}
