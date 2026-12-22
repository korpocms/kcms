import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { MembersFacade } from "../../domain/public-api/members-facade";
import type {
  StatusesState,
  StatusFilter,
  StatusForm,
} from "../views/statuses-view";
import { statusesQuery } from "./member-queries";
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
  isMember: "yes",
  nameProblem: "none",
};

/**
 * The state and actions of the status administration. With
 * copyPermissions, a duplicate also gets the permissions of the status it
 * copies; the copy's ID comes second.
 */
export function useStatusesViewModel(
  facade: MembersFacade,
  copyPermissions?: (fromId: string, toId: string) => Promise<void>,
) {
  const [selectedId, setSelectedId] = useState<string>();
  const [dialog, setDialog] = useState<Dialog>(NO_DIALOG);
  const [filter, setFilter] = useState<StatusFilter>(DEFAULT_FILTER);
  const change = useChange();
  const queryClient = useQueryClient();
  const statuses = useQuery(statusesQuery(facade));
  const selected = statuses.data?.find((status) => status.id === selectedId);

  const open = (next: Dialog): void => {
    change.clearNotice();
    setDialog(next);
  };
  const close = (): void => setDialog(NO_DIALOG);
  const selectedForm = (): StatusForm => ({
    ...EMPTY_FORM,
    displayName: selected?.displayName ?? "",
    isMember: selected?.isMember === false ? "no" : "yes",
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
        const saved = await facade.saveStatus(
          null,
          form.displayName,
          form.isMember === "yes",
        );
        if (saved.outcome === "done") {
          copyId = saved.id;
          if (sourceId !== undefined) {
            await copyPermissions?.(sourceId, saved.id);
          }
        }
        return saved.outcome;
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
    list: statuses.isPending
      ? { kind: "loading" }
      : statuses.isError
        ? { kind: "failed" }
        : statuses.data.length === 0
          ? { kind: "empty" }
          : {
              kind: "loaded",
              statuses: statuses.data.filter((status) =>
                matches(status, filter),
              ),
            },
    filter,
    selectedId,
    detail:
      selected === undefined
        ? { kind: "none" }
        : {
            kind: "existing",
            displayName: selected.displayName,
            isMember: selected.isMember,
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
    onCreate: () => open({ kind: "create", form: EMPTY_FORM }),
    onDuplicate: (displayName: string) =>
      open({ kind: "duplicate", form: { ...selectedForm(), displayName } }),
    onEdit: () => open({ kind: "edit", form: selectedForm() }),
    onDelete: () => open({ kind: "delete" }),
    onDisplayNameChange: (displayName: string) =>
      setForm((form) => ({ ...form, displayName, nameProblem: "none" })),
    onIsMemberChange: (value: string) =>
      setForm((form) => ({ ...form, isMember: value === "no" ? "no" : "yes" })),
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
            async () =>
              (
                await facade.saveStatus(
                  dialog.kind === "edit" ? (selectedId ?? null) : null,
                  form.displayName,
                  form.isMember === "yes",
                )
              ).outcome,
            { onDone: close },
          );
          return;
        }
      }
    },
    onDialogClose: close,
    onFilterChange: setFilter,
    onMove:
      filter.membership !== DEFAULT_FILTER.membership
        ? undefined
        : (id: string, toIndex: number) => {
            const list = statuses.data ?? [];
            const moved = list.find((status) => status.id === id);
            if (moved === undefined) {
              return;
            }
            const order = list.filter((status) => status.id !== id);
            order.splice(toIndex, 0, moved);
            // Shown at once; the reload after the change confirms it.
            queryClient.setQueryData(statusesQuery(facade).queryKey, order);
            change.run(() =>
              facade.reorderStatuses(order.map((status) => status.id)),
            );
          },
  };
}

const DEFAULT_FILTER: StatusFilter = { membership: "all" };

function matches(
  status: { readonly isMember: boolean },
  filter: StatusFilter,
): boolean {
  return (
    filter.membership === "all" ||
    status.isMember === (filter.membership === "member")
  );
}
