import { useState } from "react";
import {
  latestData,
  type ReadState,
} from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useChange } from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  DistributionListsFacade,
  ListDetailsEntry,
  ListInputEntry,
  ListRuleEntry,
  ListSummaryEntry,
} from "../../domain/public-api/distribution-lists-facade";
import type {
  ListSettingsForm,
  ListSettingsProblems,
  ManageListsDetail,
  ManageListsDialog,
  ManageListsList,
  ManageListsNotice,
  ManageListsState,
  ManageListsToast,
  MaybeText,
  StatusRuleRow,
} from "../views/manage-lists-view";
import {
  DISTRIBUTION_LISTS_KEY,
  listRead,
  listsRead,
} from "./distribution-list-queries";
import {
  EMPTY_SETTINGS_FORM,
  hasSettingsProblems,
  inputWithRules,
  inputWithSettings,
  NO_SETTINGS_PROBLEMS,
  settingsFormOf,
  settingsProblems,
} from "./list-form";

/**
 * The popup as the model keeps it. The editors hold the Verteiler as it
 * was when they opened, null for a new one, since saving one part of it
 * sends the other part along.
 */
type Dialog =
  | { readonly kind: "none" }
  | {
      readonly kind: "settings";
      readonly details: ListDetailsEntry | null;
      readonly form: ListSettingsForm;
      readonly problems: ListSettingsProblems;
    }
  | {
      readonly kind: "rules";
      readonly details: ListDetailsEntry;
      readonly rules: readonly StatusRuleRow[];
    }
  | { readonly kind: "delete"; readonly list: ListSummaryEntry };

/**
 * The state and actions of the management of the Verteiler (PRD 014): the
 * list, the chosen one beside it, the editors of its settings and of its
 * rules, and deleting it after asking. Creating one goes on to its rules,
 * as a new one has "Nie" for every status.
 */
export function useManageListsViewModel(
  facade: DistributionListsFacade,
  canManage: boolean,
) {
  const cache = useReadCache();
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [dialog, setDialog] = useState<Dialog>({ kind: "none" });
  const [notice, setNotice] = useState<ManageListsNotice>("none");
  const [toast, setToast] = useState<ManageListsToast>({ kind: "none" });
  const [changes, setChanges] = useState(0);
  const lists = useRead(listsRead(facade));
  const details = useRead(
    selectedId === undefined ? null : listRead(facade, selectedId),
  );
  const loaded = latestData(details) ?? null;
  const nextKey = () => {
    const key = changes + 1;
    setChanges(key);
    return key;
  };
  const refuse = (problem: Partial<ListSettingsProblems>) =>
    setDialog((open) =>
      open.kind === "settings"
        ? { ...open, problems: { ...open.problems, ...problem } }
        : open,
    );

  const save = useChange({
    run: (input: { id: string | null; list: ListInputEntry }) =>
      facade.save(input.id, input.list),
    onOutcome: (outcome) => {
      switch (outcome.kind) {
        case "saved": {
          const saved = outcome.details;
          const isNew = dialog.kind === "settings" && dialog.details === null;
          cache.set(listRead(facade, saved.list.id), saved);
          setNotice("none");
          // A new one is chosen when its rules editor closes: the record
          // panel opening together with the editor would block it.
          if (isNew) {
            setDialog(rulesDialogOf(saved));
          } else {
            setSelectedId(saved.list.id);
            setDialog({ kind: "none" });
          }
          setToast({ kind: "saved", key: nextKey() });
          return;
        }
        case "name-empty":
          refuse({ name: "missing" });
          return;
        case "name-taken":
          refuse({ name: "taken" });
          return;
        case "unknown-list":
          setNotice("gone");
          return;
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          setNotice("failed");
          return;
      }
    },
    onSettled: () => cache.invalidate(DISTRIBUTION_LISTS_KEY),
  });
  const remove = useChange({
    run: (id: string) => facade.delete(id),
    onOutcome: (outcome) => {
      setDialog({ kind: "none" });
      switch (outcome.kind) {
        // Gone either way, as the user wanted.
        case "deleted":
        case "unknown-list":
          setSelectedId(undefined);
          setNotice("none");
          setToast({ kind: "deleted", key: nextKey() });
          return;
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          setNotice("failed");
          return;
      }
    },
    onSettled: () => cache.invalidate(DISTRIBUTION_LISTS_KEY),
  });
  const busy = save.isRunning || remove.isRunning;
  const open = (next: Dialog) => {
    if (canManage) {
      setNotice("none");
      setDialog(next);
    }
  };

  const state: ManageListsState = {
    access: canManage ? "manage" : "view",
    list: listState(lists),
    selectedId,
    detail: detailState(details),
    dialog: dialogState(dialog),
    notice,
    toast,
    busy: busy ? "pending" : "enabled",
  };

  return {
    state,
    onSelect: (id: string) => {
      setSelectedId(id);
      setNotice("none");
    },
    onDetailClose: () => {
      setSelectedId(undefined);
      setNotice("none");
    },
    onCreate: () =>
      open({
        kind: "settings",
        details: null,
        form: EMPTY_SETTINGS_FORM,
        problems: NO_SETTINGS_PROBLEMS,
      }),
    onEditSettings: () => {
      if (loaded !== null) {
        open({
          kind: "settings",
          details: loaded,
          form: settingsFormOf(loaded.list),
          problems: NO_SETTINGS_PROBLEMS,
        });
      }
    },
    onEditRules: () => {
      if (loaded !== null) {
        open(rulesDialogOf(loaded));
      }
    },
    onDelete: () => {
      if (loaded !== null) {
        open({ kind: "delete", list: loaded.list });
      }
    },
    onSettingsChange: (change: Partial<ListSettingsForm>) =>
      setDialog((current) =>
        current.kind === "settings"
          ? {
              ...current,
              form: { ...current.form, ...change },
              problems: {
                name:
                  change.name === undefined ? current.problems.name : "none",
                description:
                  change.description === undefined
                    ? current.problems.description
                    : "none",
              },
            }
          : current,
      ),
    onRuleChange: (statusId: string, rule: ListRuleEntry) =>
      setDialog((current) =>
        current.kind === "rules"
          ? {
              ...current,
              rules: current.rules.map((row) =>
                row.statusId === statusId ? { ...row, rule } : row,
              ),
            }
          : current,
      ),
    onDialogSubmit: () => {
      if (busy) {
        return;
      }
      switch (dialog.kind) {
        case "none":
          return;
        case "delete":
          remove.start(dialog.list.id);
          return;
        case "rules":
          setNotice("none");
          save.start({
            id: dialog.details.list.id,
            list: inputWithRules(dialog.rules, dialog.details),
          });
          return;
        case "settings": {
          const problems = settingsProblems(dialog.form);
          if (hasSettingsProblems(problems)) {
            setDialog({ ...dialog, problems });
            return;
          }
          setNotice("none");
          save.start({
            id: dialog.details?.list.id ?? null,
            list: inputWithSettings(dialog.form, dialog.details),
          });
          return;
        }
      }
    },
    onDialogClose: () => {
      if (!busy) {
        if (dialog.kind === "rules") {
          setSelectedId(dialog.details.list.id);
        }
        setDialog({ kind: "none" });
        setNotice("none");
      }
    },
  };
}

function rulesDialogOf(details: ListDetailsEntry): Dialog {
  return { kind: "rules", details, rules: details.statusRules };
}

function listState(
  lists: ReadState<readonly ListSummaryEntry[]>,
): ManageListsList {
  switch (lists.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return lists.data.length === 0
        ? { kind: "empty" }
        : {
            kind: "loaded",
            rows: lists.data.map((list) => ({
              id: list.id,
              name: list.name,
              description: maybe(list.description),
              profile: list.hidden ? "hidden" : "shown",
              memberCount: list.memberCount,
            })),
          };
  }
}

function detailState(
  details: ReadState<ListDetailsEntry | null>,
): ManageListsDetail {
  switch (details.kind) {
    case "idle":
      return { kind: "none" };
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return details.data === null
        ? { kind: "gone" }
        : {
            kind: "loaded",
            record: {
              name: details.data.list.name,
              description: maybe(details.data.list.description),
              profile: details.data.list.hidden ? "hidden" : "shown",
              memberCount: details.data.list.memberCount,
              rules: details.data.statusRules,
            },
          };
  }
}

function dialogState(dialog: Dialog): ManageListsDialog {
  switch (dialog.kind) {
    case "none":
      return dialog;
    case "settings":
      return {
        kind: "settings",
        mode: dialog.details === null ? "create" : "change",
        form: dialog.form,
        problems: dialog.problems,
      };
    case "rules":
      return {
        kind: "rules",
        name: dialog.details.list.name,
        rules: dialog.rules,
      };
    case "delete":
      return {
        kind: "delete",
        name: dialog.list.name,
        memberCount: dialog.list.memberCount,
      };
  }
}

function maybe(text: string | null): MaybeText {
  return text === null ? { kind: "empty" } : { kind: "text", text };
}
