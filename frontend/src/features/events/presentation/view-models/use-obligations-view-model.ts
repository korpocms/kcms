import { useState } from "react";
import {
  latestData,
  type ReadState,
} from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  EventsFacade,
  ObligationEntry,
} from "../../domain/public-api/events-facade";
import type {
  ObligationForm,
  ObligationsState,
} from "../views/obligations-view";
import { obligationsRead } from "./event-queries";
import { useChange } from "./use-change";

type Dialog = "none" | "create" | "edit" | "delete";

const EMPTY_FORM: ObligationForm = {
  displayName: "",
  abbreviation: "",
  nameProblem: "none",
  abbreviationProblem: "none",
};

/**
 * The state and actions of the Verbindlichkeiten: their order, the
 * chosen one, and the dialogs that change them.
 */
export function useObligationsViewModel(facade: EventsFacade) {
  const [selectedId, setSelectedId] = useState<string>();
  const [dialog, setDialog] = useState<Dialog>("none");
  const [form, setForm] = useState<ObligationForm>(EMPTY_FORM);
  const change = useChange<"saved" | "deleted">();
  const obligations = useRead(obligationsRead(facade));
  const list = latestData(obligations) ?? [];
  const selected = list.find((obligation) => obligation.id === selectedId);

  const open = (next: Dialog): void => {
    setDialog(next);
    change.clearNotice();
  };
  const close = (): void => setDialog("none");

  const dialogState = (): ObligationsState["dialog"] => {
    switch (dialog) {
      case "none":
        return { kind: "none" };
      case "create":
      case "edit":
        return { kind: dialog, form };
      case "delete":
        return { kind: "delete", name: selected?.displayName ?? "" };
    }
  };

  const state: ObligationsState = {
    list: listState(obligations),
    selectedId,
    detail:
      selected === undefined
        ? { kind: "none" }
        : { kind: "existing", obligation: selected },
    dialog: dialogState(),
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
    onMove: (id: string, toIndex: number) => {
      const order = list.filter((obligation) => obligation.id !== id);
      const moved = list.find((obligation) => obligation.id === id);
      if (moved === undefined) {
        return;
      }
      order.splice(toIndex, 0, moved);
      change.run(() =>
        facade.reorderObligations(order.map((obligation) => obligation.id)),
      );
    },
    onCreate: () => {
      setForm(EMPTY_FORM);
      open("create");
    },
    onEdit: () => {
      setForm({
        ...EMPTY_FORM,
        displayName: selected?.displayName ?? "",
        abbreviation: selected?.abbreviation ?? "",
      });
      open("edit");
    },
    onDelete: () => open("delete"),
    onFormChange: setForm,
    onDialogSubmit: () => {
      switch (dialog) {
        case "none":
          return;
        case "create":
        case "edit": {
          const checked: ObligationForm = {
            ...form,
            nameProblem: form.displayName.trim() === "" ? "invalid" : "none",
            abbreviationProblem:
              form.abbreviation.trim() === "" ? "invalid" : "none",
          };
          if (
            checked.nameProblem === "invalid" ||
            checked.abbreviationProblem === "invalid"
          ) {
            setForm(checked);
            return;
          }
          change.run(
            () =>
              facade.saveObligation(
                dialog === "edit" ? (selectedId ?? null) : null,
                form.displayName,
                form.abbreviation,
              ),
            {
              toast: "saved",
              onDone: (id) => {
                setSelectedId(id);
                close();
              },
            },
          );
          return;
        }
        case "delete":
          change.run(() => facade.deleteObligation(selectedId ?? ""), {
            toast: "deleted",
            onDone: () => setSelectedId(undefined),
            onEnd: close,
          });
          return;
      }
    },
    onDialogClose: close,
  };
}

function listState(
  obligations: ReadState<readonly ObligationEntry[]>,
): ObligationsState["list"] {
  switch (obligations.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return { kind: "loaded", obligations: obligations.data };
  }
}
