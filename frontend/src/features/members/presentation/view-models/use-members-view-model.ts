import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type {
  MemberAccountChoice,
  MemberDetails,
  MemberFieldGroupView,
  MembersFacade,
  MembershipStatus,
} from "../../domain/public-api/members-facade";
import type {
  AccountLabel,
  DateValue,
  FieldGroupsState,
  FieldProblem,
  MemberDetailState,
  MemberDialogState,
  MemberNameForm,
  MemberStatusForm,
  MemberFilter,
  MembersState,
  StatusLabel,
} from "../views/members-view";
import {
  accountChoicesQuery,
  memberFieldsQuery,
  memberQuery,
  membersQuery,
  statusesQuery,
} from "./member-queries";
import { useChange } from "./use-change";

/**
 * The popup being edited, with what was typed so far.
 */
type Dialog =
  | { readonly kind: "none" }
  | {
      readonly kind: "create";
      readonly firstName: string;
      readonly lastName: string;
      readonly statusId: string;
      readonly since: string;
      readonly checked: boolean;
    }
  | {
      readonly kind: "rename";
      readonly firstName: string;
      readonly lastName: string;
      readonly checked: boolean;
    }
  | {
      readonly kind: "status";
      /** The change to correct, or null for a new one. */
      readonly changeId: string | null;
      readonly statusId: string;
      readonly since: string;
      readonly checked: boolean;
    }
  | {
      readonly kind: "fields";
      readonly groupKey: string;
      readonly values: Readonly<Record<string, string>>;
      readonly checked: boolean;
    }
  | {
      readonly kind: "account";
      /** The chosen account, or NO_ACCOUNT. */
      readonly accountId: string;
      readonly checked: boolean;
    }
  | {
      readonly kind: "dates";
      readonly leftAt: string;
      readonly diedAt: string;
      readonly checked: boolean;
    }
  | { readonly kind: "delete" }
  | { readonly kind: "remove-status"; readonly changeId: string };

const NO_DIALOG: Dialog = { kind: "none" };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The value of the option without an account. */
const NO_ACCOUNT = "";

/**
 * The state and actions of the member administration: the list, the
 * chosen member's data record, and the popups that change it. The chosen
 * member comes from the address; onSelect changes it, and onDeselect
 * leaves the details. The model only
 * warns early about empty, too long, or malformed fields; the server
 * decides.
 */
export function useMembersViewModel(
  facade: MembersFacade,
  selectedId: string | undefined,
  onSelect: (id: string) => void,
  onDeselect: () => void,
) {
  const [dialog, setDialog] = useState<Dialog>(NO_DIALOG);
  const [filter, setFilter] = useState<MemberFilter>(DEFAULT_FILTER);
  const change = useChange();
  const members = useQuery(membersQuery(facade));
  const statuses = useQuery(statusesQuery(facade));
  const member = useQuery({
    ...memberQuery(facade, selectedId ?? ""),
    enabled: selectedId !== undefined,
  });
  const fields = useQuery({
    ...memberFieldsQuery(facade, selectedId ?? ""),
    enabled: selectedId !== undefined,
  });
  const accounts = useQuery({
    ...accountChoicesQuery(facade),
    enabled: selectedId !== undefined,
  });
  const statusList = statuses.data ?? [];
  const groups = fields.data ?? [];
  const accountList = accounts.data ?? [];

  const open = (next: Dialog): void => {
    change.clearNotice();
    setDialog(next);
  };
  const close = (): void => setDialog(NO_DIALOG);

  const state: MembersState = {
    list: members.isPending
      ? { kind: "loading" }
      : members.isError
        ? { kind: "failed" }
        : members.data.length === 0
          ? { kind: "empty" }
          : {
              kind: "loaded",
              members: filtered(members.data, filter, statusList).map(
                (entry) => ({
                  id: entry.id,
                  name: `${entry.firstName} ${entry.lastName}`,
                  status: statusLabel(entry.statusId, statusList),
                }),
              ),
            },
    filter,
    filterStatuses: statusList.map((status) => ({
      id: status.id,
      name: status.displayName,
    })),
    selectedId,
    detail: detailState(
      selectedId,
      member,
      members.data?.find((entry) => entry.id === selectedId)?.statusId ?? null,
      fieldGroupsState(fields),
      statusList,
      accountList,
    ),
    dialog: dialogState(
      dialog,
      statusList,
      groups,
      accountList,
      selectedId,
      member.data,
    ),
    notice: change.notice,
    toast: change.toast,
    busy: change.busy,
  };

  return {
    state,
    onSelect: (id: string) => {
      close();
      change.clearNotice();
      onSelect(id);
    },
    onDetailClose: () => {
      close();
      change.clearNotice();
      onDeselect();
    },
    onFilterChange: setFilter,
    onCreate: () =>
      open({
        kind: "create",
        firstName: "",
        lastName: "",
        statusId: statusList[0]?.id ?? "",
        since: "",
        checked: false,
      }),
    onEditNames: () =>
      open({
        kind: "rename",
        firstName: member.data?.firstName ?? "",
        lastName: member.data?.lastName ?? "",
        checked: false,
      }),
    onDelete: () => open({ kind: "delete" }),
    onAddStatusChange: () =>
      open({
        kind: "status",
        changeId: null,
        statusId: statusList[0]?.id ?? "",
        since: "",
        checked: false,
      }),
    onEditStatusChange: (changeId: string) => {
      const recorded = member.data?.statusChanges.find(
        (candidate) => candidate.id === changeId,
      );
      if (recorded !== undefined) {
        open({
          kind: "status",
          changeId,
          statusId: recorded.statusId,
          since: recorded.since,
          checked: false,
        });
      }
    },
    onRemoveStatusChange: (changeId: string) =>
      open({ kind: "remove-status", changeId }),
    onRemoveCorrectedStatusChange: () => {
      if (dialog.kind === "status" && dialog.changeId !== null) {
        open({ kind: "remove-status", changeId: dialog.changeId });
      }
    },
    onEditFields: (groupKey: string) => {
      const group = groups.find((candidate) => candidate.key === groupKey);
      open({
        kind: "fields",
        groupKey,
        values: Object.fromEntries(
          (group?.fields ?? []).map((field) => [field.key, field.value ?? ""]),
        ),
        checked: false,
      });
    },
    onEditDates: () =>
      open({
        kind: "dates",
        leftAt: member.data?.leftAt ?? "",
        diedAt: member.data?.diedAt ?? "",
        checked: false,
      }),
    onLeftAtChange: (leftAt: string) =>
      update(dialog, setDialog, (current) =>
        current.kind === "dates" ? { ...current, leftAt } : current,
      ),
    onDiedAtChange: (diedAt: string) =>
      update(dialog, setDialog, (current) =>
        current.kind === "dates" ? { ...current, diedAt } : current,
      ),
    onEditAccount: () =>
      open({
        kind: "account",
        accountId: member.data?.accountId ?? NO_ACCOUNT,
        checked: false,
      }),
    onAccountChange: (accountId: string) =>
      update(dialog, setDialog, (current) =>
        current.kind === "account" ? { ...current, accountId } : current,
      ),
    onFirstNameChange: (firstName: string) =>
      update(dialog, setDialog, (current) =>
        current.kind === "create" || current.kind === "rename"
          ? { ...current, firstName }
          : current,
      ),
    onLastNameChange: (lastName: string) =>
      update(dialog, setDialog, (current) =>
        current.kind === "create" || current.kind === "rename"
          ? { ...current, lastName }
          : current,
      ),
    onStatusChange: (statusId: string) =>
      update(dialog, setDialog, (current) =>
        current.kind === "status" || current.kind === "create"
          ? { ...current, statusId }
          : current,
      ),
    onSinceChange: (since: string) =>
      update(dialog, setDialog, (current) =>
        current.kind === "status" || current.kind === "create"
          ? { ...current, since }
          : current,
      ),
    onFieldChange: (key: string, value: string) =>
      update(dialog, setDialog, (current) =>
        current.kind === "fields"
          ? { ...current, values: { ...current.values, [key]: value } }
          : current,
      ),
    onDialogSubmit: () => {
      if (dialog.kind === "none") {
        return;
      }
      switch (dialog.kind) {
        case "delete":
          if (selectedId !== undefined) {
            change.run(() => facade.deleteMember(selectedId), {
              onDone: onDeselect,
              onEnd: close,
              toast: "deleted",
            });
          }
          return;
        case "remove-status":
          if (selectedId !== undefined) {
            const changeId = dialog.changeId;
            change.run(() => facade.removeStatusChange(selectedId, changeId), {
              onEnd: close,
              toast: "deleted",
            });
          }
          return;
        case "create":
        case "rename":
        case "status":
        case "fields":
        case "account":
        case "dates":
          break;
      }
      const checked: Dialog = { ...dialog, checked: true };
      setDialog(checked);
      if (
        hasProblems(
          dialogState(
            checked,
            statusList,
            groups,
            accountList,
            selectedId,
            member.data,
          ),
        )
      ) {
        return;
      }
      switch (dialog.kind) {
        case "create":
          change.run(
            () =>
              facade.saveMember(null, dialog.firstName, dialog.lastName, {
                statusId: dialog.statusId,
                since: dialog.since,
              }),
            { onDone: close },
          );
          return;
        case "rename":
          if (selectedId !== undefined) {
            change.run(
              () =>
                facade.saveMember(
                  selectedId,
                  dialog.firstName,
                  dialog.lastName,
                ),
              { onDone: close },
            );
          }
          return;
        case "status":
          if (selectedId !== undefined && dialog.statusId !== "") {
            const changeId = dialog.changeId;
            change.run(
              () =>
                changeId === null
                  ? facade.addStatusChange(
                      selectedId,
                      dialog.statusId,
                      dialog.since,
                    )
                  : facade.updateStatusChange(
                      selectedId,
                      changeId,
                      dialog.statusId,
                      dialog.since,
                    ),
              { onDone: close },
            );
          }
          return;
        case "fields":
          if (selectedId !== undefined) {
            const values = Object.fromEntries(
              Object.entries(dialog.values).map(([key, value]) => [
                key,
                value.trim() === "" ? null : value.trim(),
              ]),
            );
            change.run(
              () =>
                facade.saveMemberFields(selectedId, dialog.groupKey, values),
              { onDone: close },
            );
          }
          return;
        case "dates":
          if (selectedId !== undefined) {
            const optional = (value: string) =>
              value.trim() === "" ? null : value.trim();
            change.run(
              () =>
                facade.saveDates(
                  selectedId,
                  optional(dialog.leftAt),
                  optional(dialog.diedAt),
                ),
              { onDone: close },
            );
          }
          return;
        case "account":
          if (selectedId !== undefined) {
            change.run(
              () =>
                facade.linkAccount(
                  selectedId,
                  dialog.accountId === NO_ACCOUNT ? null : dialog.accountId,
                ),
              { onDone: close },
            );
          }
          return;
      }
    },
    onDialogClose: close,
  };
}

function update(
  dialog: Dialog,
  setDialog: (dialog: Dialog) => void,
  change: (dialog: Dialog) => Dialog,
): void {
  setDialog(change(dialog));
}

function detailState(
  selectedId: string | undefined,
  member: ReturnType<typeof useQuery<MemberDetails>>,
  statusId: string | null,
  fieldGroups: FieldGroupsState,
  statuses: readonly MembershipStatus[],
  accounts: readonly MemberAccountChoice[],
): MemberDetailState {
  if (selectedId === undefined) {
    return { kind: "none" };
  }
  if (member.isPending) {
    return { kind: "loading" };
  }
  if (member.isError) {
    return { kind: "failed" };
  }
  return {
    kind: "existing",
    id: member.data.id,
    title: `${member.data.firstName} ${member.data.lastName}`,
    firstName: member.data.firstName,
    lastName: member.data.lastName,
    status: statusLabel(statusId, statuses),
    history: member.data.statusChanges.map((statusChange) => ({
      id: statusChange.id,
      status: statusLabel(statusChange.statusId, statuses),
      since: statusChange.since,
    })),
    canManageStatusChanges: member.data.canManageStatusChanges,
    leftAt: dateValue(member.data.leftAt),
    diedAt: dateValue(member.data.diedAt),
    account: accountLabel(member.data.accountId, accounts),
    fieldGroups,
  };
}

function dateValue(date: string | null): DateValue {
  return date === null ? { kind: "empty" } : { kind: "date", date };
}

/**
 * The linked account by name, or only that one is linked while the
 * accounts are not known, for example without the permission to read them.
 */
function accountLabel(
  accountId: string | null,
  accounts: readonly MemberAccountChoice[],
): AccountLabel {
  if (accountId === null) {
    return { kind: "none" };
  }
  const account = accounts.find((candidate) => candidate.id === accountId);
  return account === undefined
    ? { kind: "linked" }
    : { kind: "account", name: account.displayName, email: account.email };
}

function fieldGroupsState(
  fields: ReturnType<typeof useQuery<readonly MemberFieldGroupView[]>>,
): FieldGroupsState {
  if (fields.isPending) {
    return { kind: "loading" };
  }
  if (fields.isError) {
    return { kind: "failed" };
  }
  return {
    kind: "loaded",
    groups: fields.data.map((group) => ({
      key: group.key,
      title: group.title,
      rows: group.fields.map((field) => ({
        label: field.label,
        value:
          field.value === null || field.value === ""
            ? { kind: "empty" }
            : { kind: "value", text: field.value },
      })),
      links: group.links.map((link) => ({ label: link.label, href: link.url })),
    })),
  };
}

function dialogState(
  dialog: Dialog,
  statuses: readonly MembershipStatus[],
  groups: readonly MemberFieldGroupView[],
  accounts: readonly MemberAccountChoice[],
  selectedId: string | undefined,
  member: MemberDetails | undefined,
): MemberDialogState {
  switch (dialog.kind) {
    case "none":
      return { kind: "none" };
    case "create":
      return {
        kind: "create",
        form: nameForm(dialog),
        status: statusForm(dialog, statuses),
      };
    case "rename":
      return { kind: "rename", form: nameForm(dialog) };
    case "status":
      return {
        kind: "status",
        mode: dialog.changeId === null ? "new" : "correct",
        // A member keeps at least one status change.
        canRemove: (member?.statusChanges.length ?? 0) > 1,
        ...statusForm(dialog, statuses),
      };
    case "fields": {
      const group = groups.find(
        (candidate) => candidate.key === dialog.groupKey,
      );
      return {
        kind: "fields",
        title: group?.title ?? "",
        // A long form gets more room than a dialog.
        presentation: (group?.fields.length ?? 0) > 6 ? "side-panel" : "dialog",
        fields: (group?.fields ?? []).map((field) => {
          const value = dialog.values[field.key] ?? "";
          return {
            key: field.key,
            label: field.label,
            value,
            hint: field.hint ?? undefined,
            problem: dialog.checked ? fieldProblem(field, value) : "none",
          };
        }),
      };
    }
    case "account":
      return {
        kind: "account",
        choices: [
          { kind: "none", value: NO_ACCOUNT },
          // An account linked to another member is left out; the server
          // refuses it anyway.
          ...accounts
            .filter(
              (account) =>
                account.memberId === null || account.memberId === selectedId,
            )
            .map((account) => ({
              kind: "account" as const,
              value: account.id,
              name: account.displayName,
              email: account.email,
            })),
        ],
        accountId: dialog.accountId,
      };
    case "dates":
      return {
        kind: "dates",
        leftAt: dialog.leftAt,
        diedAt: dialog.diedAt,
        leftAtProblem: dateProblem(dialog.checked, dialog.leftAt),
        diedAtProblem: dateProblem(dialog.checked, dialog.diedAt),
      };
    case "delete":
      return {
        kind: "delete",
        name: `${member?.firstName ?? ""} ${member?.lastName ?? ""}`,
      };
    case "remove-status": {
      const recorded = member?.statusChanges.find(
        (candidate) => candidate.id === dialog.changeId,
      );
      return {
        kind: "remove-status",
        status: statusLabel(recorded?.statusId ?? null, statuses),
        since: recorded?.since ?? "",
      };
    }
  }
}

// An empty date clears it.
function dateProblem(checked: boolean, value: string): FieldProblem {
  return checked && value.trim() !== "" && !DATE.test(value.trim())
    ? "invalid"
    : "none";
}

/**
 * Whether a value breaks the limits its feature announced. An empty
 * optional field is fine; it clears the value.
 */
function fieldProblem(
  field: MemberFieldGroupView["fields"][number],
  value: string,
): FieldProblem {
  const trimmed = value.trim();
  if (trimmed === "") {
    return field.required ? "missing" : "none";
  }
  if (trimmed.length > field.maxLength) {
    return "too-long";
  }
  if (field.pattern !== null && !new RegExp(field.pattern).test(trimmed)) {
    return "invalid";
  }
  return "none";
}

function nameForm(dialog: {
  readonly firstName: string;
  readonly lastName: string;
  readonly checked: boolean;
}): MemberNameForm {
  const missing =
    dialog.firstName.trim() === "" || dialog.lastName.trim() === "";
  return {
    firstName: dialog.firstName,
    lastName: dialog.lastName,
    problem: dialog.checked && missing ? "missing" : "none",
  };
}

function statusForm(
  dialog: {
    readonly statusId: string;
    readonly since: string;
    readonly checked: boolean;
  },
  statuses: readonly MembershipStatus[],
): MemberStatusForm {
  return {
    statusOptions: statuses.map((status) => ({
      value: status.id,
      label: status.displayName,
    })),
    statusId: dialog.statusId,
    since: dialog.since,
    sinceProblem:
      dialog.checked && !DATE.test(dialog.since) ? "invalid" : "none",
  };
}

function hasProblems(dialog: MemberDialogState): boolean {
  switch (dialog.kind) {
    case "none":
      return false;
    case "create":
      return (
        dialog.form.problem !== "none" || statusFormHasProblems(dialog.status)
      );
    case "rename":
      return dialog.form.problem !== "none";
    case "status":
      return statusFormHasProblems(dialog);
    case "fields":
      return dialog.fields.some((field) => field.problem !== "none");
    case "dates":
      return dialog.leftAtProblem !== "none" || dialog.diedAtProblem !== "none";
    case "account":
    case "delete":
    case "remove-status":
      return false;
  }
}

function statusFormHasProblems(form: MemberStatusForm): boolean {
  return form.sinceProblem !== "none" || form.statusId === "";
}

function statusLabel(
  statusId: string | null,
  statuses: readonly MembershipStatus[],
): StatusLabel {
  if (statusId === null) {
    return { kind: "none" };
  }
  const status = statuses.find((candidate) => candidate.id === statusId);
  return status === undefined
    ? { kind: "unknown" }
    : { kind: "status", name: status.displayName };
}

const DEFAULT_FILTER: MemberFilter = { status: { kind: "all" }, sort: "name" };

/**
 * The members the filter shows, in its order. The name order is the one
 * they come in; the status order is that of the statuses, members without
 * a known status last.
 */
function filtered<T extends { readonly statusId: string | null }>(
  members: readonly T[],
  filter: MemberFilter,
  statuses: readonly MembershipStatus[],
): readonly T[] {
  const shown = members.filter((member) =>
    matchesStatus(member.statusId, filter.status),
  );
  switch (filter.sort) {
    case "name":
      return shown;
    case "status": {
      const rank = (member: T): number => {
        const index = statuses.findIndex(
          (status) => status.id === member.statusId,
        );
        return index === -1 ? statuses.length : index;
      };
      // sort is stable, so members of one status keep the name order.
      return [...shown].sort((a, b) => rank(a) - rank(b));
    }
  }
}

function matchesStatus(
  statusId: string | null,
  status: MemberFilter["status"],
): boolean {
  switch (status.kind) {
    case "all":
      return true;
    case "none":
      return statusId === null;
    case "status":
      return statusId === status.id;
  }
}
