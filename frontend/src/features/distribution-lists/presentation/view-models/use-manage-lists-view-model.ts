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
  ListMemberEntry,
  ListRuleEntry,
  ListSummaryEntry,
} from "../../domain/public-api/distribution-lists-facade";
import type {
  ListSettingsForm,
  ListSettingsProblems,
  ManageListsDetail,
  ManageListsDialog,
  ManageListsList,
  ManageListsMember,
  ManageListsMembers,
  ManageListsNotice,
  ManageListsState,
  ManageListsToast,
  MaybeText,
  PositionRuleRow,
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
  positionRowsOf,
  settingsFormOf,
  settingsProblems,
  withPositionRow,
} from "./list-form";

/** How many members the record shows at first, and how many more each time. */
const MEMBERS_PAGE_SIZE = 100;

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
      readonly positionRules: readonly PositionRuleRow[];
      /** How many rows were added, for the key of the next one. */
      readonly added: number;
    }
  | { readonly kind: "delete"; readonly list: ListSummaryEntry };

type RulesDialog = Extract<Dialog, { kind: "rules" }>;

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
  const [shownMembers, setShownMembers] = useState(MEMBERS_PAGE_SIZE);
  const [dialog, setDialog] = useState<Dialog>({ kind: "none" });
  const [notice, setNotice] = useState<ManageListsNotice>("none");
  const [toast, setToast] = useState<ManageListsToast>({ kind: "none" });
  const [changes, setChanges] = useState(0);
  const lists = useRead(listsRead(facade));
  const details = useRead(
    selectedId === undefined ? null : listRead(facade, selectedId),
  );
  const loaded = latestData(details) ?? null;
  const select = (id: string | undefined) => {
    setSelectedId(id);
    if (id !== selectedId) {
      setShownMembers(MEMBERS_PAGE_SIZE);
    }
  };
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
            select(saved.list.id);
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
          select(undefined);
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

  const changePositionRules = (change: (open: RulesDialog) => RulesDialog) =>
    setDialog((current) =>
      current.kind === "rules" ? change(current) : current,
    );

  const state: ManageListsState = {
    access: canManage ? "manage" : "view",
    list: listState(lists),
    selectedId,
    detail: detailState(details, shownMembers),
    dialog: dialogState(dialog),
    notice,
    toast,
    busy: busy ? "pending" : "enabled",
  };

  return {
    state,
    onSelect: (id: string) => {
      select(id);
      setNotice("none");
    },
    onDetailClose: () => {
      select(undefined);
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
    onPositionRuleAdd: () =>
      changePositionRules((open) => ({
        ...open,
        added: open.added + 1,
        positionRules: withPositionRow(
          open.positionRules,
          open.details.positions,
          `added-${open.added}`,
        ),
      })),
    onPositionRuleChange: (
      key: string,
      change: Partial<Omit<PositionRuleRow, "key">>,
    ) =>
      changePositionRules((open) => ({
        ...open,
        positionRules: open.positionRules.map((row) =>
          row.key === key ? { ...row, ...change } : row,
        ),
      })),
    onPositionRuleRemove: (key: string) =>
      changePositionRules((open) => ({
        ...open,
        positionRules: open.positionRules.filter((row) => row.key !== key),
      })),
    onMoreMembers: () =>
      setShownMembers((current) => current + MEMBERS_PAGE_SIZE),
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
            list: inputWithRules(
              dialog.rules,
              dialog.positionRules,
              dialog.details,
            ),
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
          select(dialog.details.list.id);
        }
        setDialog({ kind: "none" });
        setNotice("none");
      }
    },
  };
}

function rulesDialogOf(details: ListDetailsEntry): Dialog {
  return {
    kind: "rules",
    details,
    rules: details.statusRules,
    positionRules: positionRowsOf(details),
    added: 0,
  };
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
  shownMembers: number,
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
              positionRules: details.data.positionRules,
              positions: details.data.positions,
              members: membersState(details.data.members, shownMembers),
            },
          };
  }
}

function membersState(
  members: readonly ListMemberEntry[],
  shown: number,
): ManageListsMembers {
  return members.length === 0
    ? { kind: "empty" }
    : {
        kind: "some",
        rows: members.slice(0, shown).map(memberRow),
        more: members.length > shown ? "available" : "none",
      };
}

function memberRow(member: ListMemberEntry): ManageListsMember {
  const subject = member.subjectName ?? "";
  return {
    id: member.memberRef,
    name: member.name,
    status: maybe(member.statusName),
    reason:
      member.reason === "status" || member.reason === "position"
        ? { kind: member.reason, name: subject }
        : { kind: member.reason },
  };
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
        positionRules: dialog.positionRules,
        positions: dialog.details.positions,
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
