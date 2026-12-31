import { useState } from "react";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import {
  type ReportedOutcome,
  useChange,
} from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  ChargierenDateEntry,
  ChargierenFacade,
  DateDeleteOutcome,
  DateInputEntry,
  DateSaveOutcome,
  HostEntry,
} from "../../domain/public-api/chargieren-facade";
import type {
  DateEditorState,
  DateForm,
  EditorNotice,
  HostChoices,
  SavedToast,
} from "../views/date-editor-view";
import { CHARGIEREN_KEY, choicesRead, dateRead } from "./chargieren-queries";
import { checkedForm, EMPTY_FORM, formOf, typed } from "./date-form";

type Dialog =
  | { readonly kind: "none" }
  | { readonly kind: "create" }
  | { readonly kind: "edit"; readonly date: ChargierenDateEntry }
  | { readonly kind: "delete"; readonly date: ChargierenDateEntry };

type Input =
  | {
      readonly kind: "save";
      readonly id: string | null;
      readonly input: DateInputEntry;
    }
  | { readonly kind: "delete"; readonly id: string };

type Outcome = DateSaveOutcome | DateDeleteOutcome;

/**
 * The dialogs that create, change, and delete a Chargiertermin, for a
 * page that offers them to those who manage Chargiertermine. initial
 * says whether a new one is entered from the start, on day, YYYY-MM-DD,
 * if given. onSaved runs after
 * the saved one is known, onDeleted as soon as one is deleted, before
 * the pages that show it load again.
 */
export function useDateEditor(
  facade: ChargierenFacade,
  options: {
    readonly initial: "none" | "create";
    readonly day?: string;
    readonly timeZone: string;
    readonly onSaved?: (date: ChargierenDateEntry) => void;
    readonly onDeleted?: () => void;
    readonly onClose?: () => void;
  },
) {
  const [dialog, setDialog] = useState<Dialog>({ kind: options.initial });
  const [form, setForm] = useState<DateForm>({
    ...EMPTY_FORM,
    date: options.day ?? "",
  });
  const [notice, setNotice] = useState<EditorNotice>("none");
  const [saved, setSaved] = useState<SavedToast>({ kind: "none" });
  const cache = useReadCache();
  const isEditing = dialog.kind === "create" || dialog.kind === "edit";
  const choices = useRead(isEditing ? choicesRead(facade) : null);

  const show = (next: Dialog): void => {
    setDialog(next);
    setNotice("none");
  };
  const refuse = (outcome: ReportedOutcome<Outcome>): void => {
    switch (outcome.kind) {
      case "saved":
      case "deleted":
        return;
      case "name-missing":
        setForm((last) => ({ ...last, nameProblem: "invalid" }));
        return;
      case "unknown-host":
        setForm((last) => ({ ...last, hostProblem: "invalid" }));
        return;
      case "unknown-date":
        setNotice("unknown-date");
        return;
      case "serverError":
      case "timeout":
      case "unreachable":
      case "invalidResponse":
        setNotice("failed");
    }
  };
  const change = useChange<Outcome, Input>({
    run: (input) =>
      input.kind === "save"
        ? facade.save(input.id, input.input)
        : facade.delete(input.id),
    onOutcome: (outcome) => {
      if (outcome.kind === "saved") {
        cache.set(dateRead(facade, outcome.date.slug), outcome.date);
      }
      if (outcome.kind === "deleted") {
        options.onDeleted?.();
      }
      refuse(outcome);
    },
    onSettled: () => cache.invalidate(CHARGIEREN_KEY),
  });
  const start = (input: Input): void => {
    if (change.isRunning) {
      return;
    }
    setNotice("none");
    change.start(input, (outcome) => {
      if (outcome.kind === "saved") {
        setDialog({ kind: "none" });
        setSaved((last) => ({
          kind: "shown",
          key: last.kind === "shown" ? last.key + 1 : 1,
        }));
        options.onSaved?.(outcome.date);
      }
      // The question before deleting cannot say why it failed; the page can.
      if (input.kind === "delete") {
        setDialog({ kind: "none" });
      }
    });
  };
  const save = (id: string | null, timeZone: string): void => {
    const checked = checkedForm(form, timeZone);
    setForm(checked.form);
    if (checked.input !== null) {
      start({ kind: "save", id, input: checked.input });
    }
  };

  const hostChoices = (): HostChoices => {
    const current = dialog.kind === "edit" ? dialog.date.host : null;
    switch (choices.kind) {
      case "idle":
      case "loading":
        return { kind: "loading", hosts: current === null ? [] : [current] };
      case "failed":
        return { kind: "failed", hosts: current === null ? [] : [current] };
      case "loaded":
        return {
          kind: "loaded",
          hosts: withCurrent(choices.data.hosts, current),
        };
    }
  };
  const dialogState = (): DateEditorState["dialog"] => {
    switch (dialog.kind) {
      case "none":
        return { kind: "none" };
      case "create":
      case "edit":
        return { kind: dialog.kind, form, choices: hostChoices() };
      case "delete":
        return { kind: "delete", name: dialog.date.name };
    }
  };
  const state: DateEditorState = {
    dialog: dialogState(),
    notice,
    saved,
    busy: change.isRunning ? "pending" : "enabled",
  };

  return {
    state,
    edit: (date: ChargierenDateEntry) => {
      setForm(formOf(date));
      show({ kind: "edit", date });
    },
    remove: (date: ChargierenDateEntry) => show({ kind: "delete", date }),
    onFormChange: (next: DateForm) => setForm((last) => typed(last, next)),
    onSubmit: () => {
      switch (dialog.kind) {
        case "none":
          return;
        case "create":
          save(null, options.timeZone);
          return;
        case "edit":
          save(dialog.date.id, dialog.date.timeZone);
          return;
        case "delete":
          start({ kind: "delete", id: dialog.date.id });
      }
    },
    onClose: () => {
      show({ kind: "none" });
      options.onClose?.();
    },
  };
}

/**
 * The hosts to choose from with the present one, which the register may
 * no longer list.
 */
function withCurrent(
  hosts: readonly HostEntry[],
  current: HostEntry | null,
): readonly HostEntry[] {
  return current === null || hosts.some((host) => host.id === current.id)
    ? hosts
    : [current, ...hosts];
}
