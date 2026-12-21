import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { MembersFacade } from "../../domain/public-api/members-facade";
import type { StatusesState, StatusForm } from "../views/statuses-view";
import { statusesQuery } from "./member-queries";
import { useChange } from "./use-change";

/**
 * The popup being edited: none, a new status, the chosen one, or the
 * question before deleting it.
 */
type Dialog =
  | { readonly kind: "none" }
  | { readonly kind: "create" | "edit"; readonly form: StatusForm }
  | { readonly kind: "delete" };

const NO_DIALOG: Dialog = { kind: "none" };

const EMPTY_FORM: StatusForm = {
  displayName: "",
  isMember: "yes",
  nameProblem: "none",
};

/**
 * The state and actions of the status administration.
 */
export function useStatusesViewModel(facade: MembersFacade) {
  const [selectedId, setSelectedId] = useState<string>();
  const [dialog, setDialog] = useState<Dialog>(NO_DIALOG);
  const change = useChange();
  const queryClient = useQueryClient();
  const statuses = useQuery(statusesQuery(facade));
  const selected = statuses.data?.find((status) => status.id === selectedId);

  const open = (next: Dialog): void => {
    change.clearNotice();
    setDialog(next);
  };
  const close = (): void => setDialog(NO_DIALOG);
  const setForm = (update: (form: StatusForm) => StatusForm): void => {
    if (dialog.kind === "create" || dialog.kind === "edit") {
      setDialog({ ...dialog, form: update(dialog.form) });
    }
  };

  const state: StatusesState = {
    list: statuses.isPending
      ? { kind: "loading" }
      : statuses.isError
        ? { kind: "failed" }
        : statuses.data.length === 0
          ? { kind: "empty" }
          : { kind: "loaded", statuses: statuses.data },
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
    onEdit: () =>
      open({
        kind: "edit",
        form: {
          ...EMPTY_FORM,
          displayName: selected?.displayName ?? "",
          isMember: selected?.isMember === false ? "no" : "yes",
        },
      }),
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
        case "edit": {
          const form = dialog.form;
          if (form.displayName.trim() === "") {
            setDialog({ ...dialog, form: { ...form, nameProblem: "invalid" } });
            return;
          }
          change.run(
            () =>
              facade.saveStatus(
                dialog.kind === "edit" ? (selectedId ?? null) : null,
                form.displayName,
                form.isMember === "yes",
              ),
            { onDone: close },
          );
          return;
        }
      }
    },
    onDialogClose: close,
    onMove: (id: string, toIndex: number) => {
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
