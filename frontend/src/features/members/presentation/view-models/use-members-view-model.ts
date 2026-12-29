import { useState } from "react";
import {
  latestData,
  type PagedReadState,
  type ReadState,
} from "../../../../core/query/public-api/read";
import {
  usePagedRead,
  useRead,
} from "../../../../core/query/public-api/use-read";
import { hasKeyword } from "../../../../core/search-query/public-api/search-query";
import { useQuerySearch } from "../../../../core/search-query/public-api/query-search";
import { useSearchQuery } from "../../../../core/search-query/public-api/search-query-context";
import type {
  FoundMembers,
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
  MemberListState,
  MemberStatusForm,
  MembersState,
  MoreMembers,
} from "../views/members-view";
import {
  accountChoicesRead,
  memberFieldsRead,
  memberRead,
  memberSearchRead,
  nextOffset,
  statusesRead,
} from "./member-queries";
import { foundMemberItems, statusLabel } from "./member-list";
import {
  type MemberCriteria,
  memberCriteriaOf,
  narrowsMembers,
  NO_STATUS,
  withoutFilters,
} from "./member-search";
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
 * How a change of the query came about: typing, which replaces the
 * address, or a filter control, which adds a history entry (PRD 011,
 * "The query is part of the URL").
 */
export type QueryChange = "typing" | "control";

/**
 * What the member administration takes from its address: the chosen
 * member and the query, with the actions that change them.
 */
export type MembersAddress = {
  readonly selectedId: string | undefined;
  readonly query: string;
  readonly onSelect: (id: string) => void;
  readonly onDeselect: () => void;
  readonly onQueryChange: (query: string, change: QueryChange) => void;
};

/** The orders of the sort menu, by name first, the default. */
const MEMBER_SORTS = [
  { id: "name", sort: { field: "name", direction: "asc" } },
  { id: "status", sort: { field: "status", direction: "asc" } },
] as const;

/**
 * The state and actions of the member administration: the list, the
 * chosen member's data record, and the popups that change it. The chosen
 * member and the query come from the address. The server searches the
 * members for the query once typing pauses (PRD 011); the filter menu
 * reads its choice from the query and writes it there. The model only
 * warns early about empty, too long, or malformed fields; the server
 * decides.
 */
export function useMembersViewModel(
  facade: MembersFacade,
  address: MembersAddress,
) {
  const { selectedId, onSelect, onDeselect } = address;
  const [dialog, setDialog] = useState<Dialog>(NO_DIALOG);
  const change = useChange();
  const statuses = latestData(useRead(statusesRead(facade)));
  const statusList = statuses ?? [];
  // A status the menu can show, members without one among them, is a
  // tag, not text (ADR 049); the view names those without one.
  const query = useQuerySearch<never>({
    view: "members",
    text: address.query,
    onText: address.onQueryChange,
    // An order the sort menu shows is its tag, not text too.
    tagged: (parsed) => (hasKeyword(parsed, "sort") ? ["sort"] : []),
    filters: [
      {
        keyword: "status",
        offers: "every",
        values: [
          ...statusList.map((status) => ({
            id: status.id,
            value: status.displayName,
            label: status.displayName,
          })),
          { id: NO_STATUS, value: NO_STATUS, spellings: ["keiner"], label: "" },
        ],
      },
    ],
  });
  const { today } = useSearchQuery();
  const criteria = memberCriteriaOf(query.settled);
  const pages = usePagedRead(
    criteria !== null && query.settled.problems.length === 0
      ? memberSearchRead(facade, criteria)
      : null,
  );
  const selected = useRead(
    selectedId === undefined ? null : memberRead(facade, selectedId),
  );
  const member = latestData(selected);
  const fields = useRead(
    selectedId === undefined ? null : memberFieldsRead(facade, selectedId),
  );
  const accounts = useRead(
    selectedId === undefined ? null : accountChoicesRead(facade),
  );
  const groups = latestData(fields) ?? [];
  const accountList = latestData(accounts) ?? [];

  const open = (next: Dialog): void => {
    change.clearNotice();
    setDialog(next);
  };
  const close = (): void => setDialog(NO_DIALOG);

  const state: MembersState = {
    search: {
      query: query.search.query,
      marks: query.search.marks,
      problems: query.search.problems,
      completions: query.search.completions,
    },
    suggestions: query.search.suggestions,
    statusSections:
      statuses === undefined
        ? []
        : query.sections.map((section) => ({
            ...section,
            options: section.options.map((option) => ({
              id: option.id,
              label: option.label,
              kind: option.id === NO_STATUS ? "none" : "named",
            })),
          })),
    list: listState(
      query.settled.problems.length > 0,
      criteria,
      pages.state,
      statusList,
    ),
    sortSection: query.sortSection(MEMBER_SORTS),
    selectedId,
    detail: detailState(
      selectedId,
      selected,
      today,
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
      member,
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
    onQueryChange: query.search.onQueryChange,
    onQueryCommit: query.search.onCommit,
    onFilterReset: () => query.write(withoutFilters(query.text)),
    onLoadMore: pages.loadMore,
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
        firstName: member?.firstName ?? "",
        lastName: member?.lastName ?? "",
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
      const recorded = member?.statusChanges.find(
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
        leftAt: member?.leftAt ?? "",
        diedAt: member?.diedAt ?? "",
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
        accountId: member?.accountId ?? NO_ACCOUNT,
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
            member,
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
  member: ReadState<MemberDetails>,
  today: string,
  fieldGroups: FieldGroupsState,
  statuses: readonly MembershipStatus[],
  accounts: readonly MemberAccountChoice[],
): MemberDetailState {
  if (selectedId === undefined) {
    return { kind: "none" };
  }
  switch (member.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return existingState(member.data, today, fieldGroups, statuses, accounts);
  }
}

function existingState(
  member: MemberDetails,
  today: string,
  fieldGroups: FieldGroupsState,
  statuses: readonly MembershipStatus[],
  accounts: readonly MemberAccountChoice[],
): MemberDetailState {
  return {
    kind: "existing",
    id: member.id,
    title: `${member.firstName} ${member.lastName}`,
    firstName: member.firstName,
    lastName: member.lastName,
    status: statusLabel(currentStatusId(member, today), statuses),
    history: member.statusChanges.map((statusChange) => ({
      id: statusChange.id,
      status: statusLabel(statusChange.statusId, statuses),
      since: statusChange.since,
    })),
    canManageStatusChanges: member.canManageStatusChanges,
    leftAt: dateValue(member.leftAt),
    diedAt: dateValue(member.diedAt),
    account: accountLabel(member.accountId, accounts),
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
  fields: ReadState<readonly MemberFieldGroupView[]>,
): FieldGroupsState {
  switch (fields.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return { kind: "loaded", groups: fields.data.map(fieldGroupState) };
  }
}

function fieldGroupState(
  group: MemberFieldGroupView,
): Extract<FieldGroupsState, { kind: "loaded" }>["groups"][number] {
  return {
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

/**
 * The list for the settled query: invalid while it has problems, nothing
 * found when no member can match, empty when the association has no
 * members at all, else the members found with their highlights and
 * whether any of them is a guess.
 */
function listState(
  isInvalid: boolean,
  criteria: MemberCriteria | null,
  pages: PagedReadState<FoundMembers>,
  statuses: readonly MembershipStatus[],
): MemberListState {
  if (isInvalid) {
    return { kind: "invalid" };
  }
  if (criteria === null) {
    return { kind: "nothing-found" };
  }
  switch (pages.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      // Reloading failed; the members from before stay.
      return pages.previous === undefined
        ? { kind: "failed" }
        : foundState(
            criteria,
            pages.previous,
            nextOffset(pages.previous) === null ? "none" : "available",
            statuses,
          );
    case "loaded":
      return foundState(criteria, pages.data, pages.more, statuses);
  }
}

function foundState(
  criteria: MemberCriteria,
  pages: readonly FoundMembers[],
  more: MoreMembers,
  statuses: readonly MembershipStatus[],
): MemberListState {
  const members = pages.flatMap((page) => page.members);
  if (members.length === 0) {
    return narrowsMembers(criteria)
      ? { kind: "nothing-found" }
      : { kind: "empty" };
  }
  return {
    kind: "loaded",
    ...foundMemberItems(members, statuses),
    more,
  };
}

/**
 * The status the member has today, YYYY-MM-DD in the instance's time
 * zone: that of the latest status change that has begun, or null. Dates
 * of that form compare as text.
 */
function currentStatusId(member: MemberDetails, today: string): string | null {
  const begun = member.statusChanges.filter((change) => change.since <= today);
  return (
    begun.reduce<(typeof begun)[number] | null>(
      (latest, change) =>
        latest === null || change.since >= latest.since ? change : latest,
      null,
    )?.statusId ?? null
  );
}
