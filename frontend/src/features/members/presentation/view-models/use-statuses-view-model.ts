import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { MembersFacade } from "../../domain/public-api/members-facade";
import type { StatusesState, StatusForm } from "../views/statuses-view";
import { statusesQuery } from "./member-queries";
import { useChange } from "./use-change";

type Selection =
  | { readonly kind: "none" }
  | { readonly kind: "new" }
  | { readonly kind: "existing"; readonly id: string };

const EMPTY_FORM: StatusForm = {
  displayName: "",
  isMember: "yes",
  nameProblem: "none",
};

/**
 * The state and actions of the status administration.
 */
export function useStatusesViewModel(facade: MembersFacade) {
  const [selection, setSelection] = useState<Selection>({ kind: "none" });
  const [form, setForm] = useState<StatusForm>(EMPTY_FORM);
  const change = useChange();
  const queryClient = useQueryClient();
  const statuses = useQuery(statusesQuery(facade));
  const selectedId = selection.kind === "existing" ? selection.id : undefined;
  const selected = statuses.data?.find((status) => status.id === selectedId);

  const select = (next: Selection, nextForm: StatusForm): void => {
    setSelection(next);
    setForm(nextForm);
    change.clearNotice();
  };

  const state: StatusesState = {
    list: statuses.isPending
      ? { kind: "loading" }
      : statuses.isError
        ? { kind: "failed" }
        : { kind: "loaded", statuses: statuses.data },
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
      const status = statuses.data?.find((candidate) => candidate.id === id);
      select(
        { kind: "existing", id },
        {
          ...EMPTY_FORM,
          displayName: status?.displayName ?? "",
          isMember: status?.isMember === false ? "no" : "yes",
        },
      );
    },
    onCreate: () => select({ kind: "new" }, EMPTY_FORM),
    onDisplayNameChange: (displayName: string) =>
      setForm({ ...form, displayName, nameProblem: "none" }),
    onIsMemberChange: (value: string) =>
      setForm({ ...form, isMember: value === "no" ? "no" : "yes" }),
    onSave: () => {
      if (form.displayName.trim() === "") {
        setForm({ ...form, nameProblem: "invalid" });
        return;
      }
      change.run(
        () =>
          facade.saveStatus(
            selectedId ?? null,
            form.displayName,
            form.isMember === "yes",
          ),
        () => {
          if (selection.kind === "new") {
            setSelection({ kind: "none" });
          }
        },
      );
    },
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
    onDelete: () => {
      if (selectedId !== undefined) {
        change.run(
          () => facade.deleteStatus(selectedId),
          () => setSelection({ kind: "none" }),
        );
      }
    },
  };
}
