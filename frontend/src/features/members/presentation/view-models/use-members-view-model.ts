import {
  type InfiniteData,
  type UseInfiniteQueryResult,
  useInfiniteQuery,
  useQuery,
} from "@tanstack/react-query";
import { useState } from "react";
import type { ParsedQuery } from "../../../../core/search-query/public-api/search-query";
import { useSearchQuery } from "../../../../core/search-query/public-api/search-query-context";
import {
  queryMarks,
  useViewQuery,
  viewQueryHint,
} from "../../../../core/search-query/public-api/view-query";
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
  MemberSearchField,
  MemberStatusChoice,
  MemberStatusForm,
  MembersState,
  MoreMembers,
  StatusLabel,
} from "../views/members-view";
import {
  accountChoicesQuery,
  memberFieldsQuery,
  memberQuery,
  memberSearchQuery,
  statusesQuery,
} from "./member-queries";
import {
  type MemberCriteria,
  memberCriteriaOf,
  narrowsMembers,
  sortChoiceOf,
  statusChoiceOf,
  withSortChoice,
  withStatusChoice,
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
 * member and the query, with the actions that change them, and the
 * address of a query in the global search.
 */
export type MembersAddress = {
  readonly selectedId: string | undefined;
  readonly query: string;
  readonly onSelect: (id: string) => void;
  readonly onDeselect: () => void;
  readonly onQueryChange: (query: string, change: QueryChange) => void;
  readonly globalSearchHref: (query: string) => string;
};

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
  const query = useViewQuery("members", address.query);
  const { today } = useSearchQuery();
  const criteria = memberCriteriaOf(query.settled);
  const pages = useInfiniteQuery({
    ...memberSearchQuery(facade, criteria ?? NO_ONE),
    enabled: criteria !== null && query.settled.problems.length === 0,
  });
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

  const statusNames = statusList.map((status) => ({
    id: status.id,
    displayName: status.displayName,
  }));
  const typed = query.parsed;
  // A control writes the query and searches for it at once.
  const writeQuery = (text: string): void => {
    query.settle(text);
    address.onQueryChange(text, "control");
  };

  const open = (next: Dialog): void => {
    change.clearNotice();
    setDialog(next);
  };
  const close = (): void => setDialog(NO_DIALOG);

  const state: MembersState = {
    search: searchField(typed, address.globalSearchHref),
    list: listState(
      query.settled.problems.length > 0,
      criteria,
      pages,
      statusList,
    ),
    filter: {
      status: statusChoiceOf(typed, statusNames),
      sort: sortChoiceOf(typed),
    },
    filterStatuses: statusList.map((status) => ({
      id: status.id,
      name: status.displayName,
    })),
    selectedId,
    detail: detailState(
      selectedId,
      member,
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
    onQueryChange: (text: string) => {
      query.type(text);
      address.onQueryChange(text, "typing");
    },
    onStatusFilter: (choice: MemberStatusChoice) => {
      switch (choice.kind) {
        case "all":
        case "none":
          writeQuery(withStatusChoice(typed.text, choice));
          return;
        case "status": {
          const status = statusList.find(
            (candidate) => candidate.id === choice.id,
          );
          if (status !== undefined) {
            writeQuery(
              withStatusChoice(typed.text, {
                kind: "status",
                name: status.displayName,
              }),
            );
          }
          return;
        }
      }
    },
    onSortChange: (sort: "name" | "status") =>
      writeQuery(withSortChoice(typed.text, sort)),
    onFilterReset: () => writeQuery(withoutFilters(typed.text)),
    onLoadMore: () => {
      void pages.fetchNextPage();
    },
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
  today: string,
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
    status: statusLabel(currentStatusId(member.data, today), statuses),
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

/** Criteria for the disabled search when no member can match. */
const NO_ONE: MemberCriteria = {
  words: [],
  phrases: [],
  excluded: [],
  statuses: { names: [], none: false, negated: false },
  sort: { field: "name", direction: "asc" },
};

type MemberPages = UseInfiniteQueryResult<
  InfiniteData<FoundMembers, number>,
  Error
>;

/**
 * The search field: the query as typed with its marks, and the general
 * hint with the same query in the global search while it has problems.
 */
function searchField(
  parsed: ParsedQuery,
  globalSearchHref: (query: string) => string,
): MemberSearchField {
  const hint = viewQueryHint(parsed);
  return {
    query: parsed.text,
    marks: queryMarks(parsed),
    hint:
      hint === "none"
        ? { kind: "none" }
        : { kind: hint, href: globalSearchHref(parsed.text) },
  };
}

/**
 * The list for the settled query: invalid while it has problems, nothing
 * found when no member can match, empty when the association has no
 * members at all, else the members found with their highlights.
 */
function listState(
  isInvalid: boolean,
  criteria: MemberCriteria | null,
  pages: MemberPages,
  statuses: readonly MembershipStatus[],
): MemberListState {
  if (isInvalid) {
    return { kind: "invalid" };
  }
  if (criteria === null) {
    return { kind: "nothing-found" };
  }
  if (pages.isPending) {
    return { kind: "loading" };
  }
  if (pages.isError && pages.data === undefined) {
    return { kind: "failed" };
  }
  const loaded = pages.data?.pages ?? [];
  const members = loaded.flatMap((page) => page.members);
  if (members.length === 0) {
    return narrowsMembers(criteria)
      ? { kind: "nothing-found" }
      : { kind: "empty" };
  }
  return {
    kind: "loaded",
    members: members.map((member) => ({
      id: member.id,
      name: `${member.firstName} ${member.lastName}`,
      highlights: member.highlights,
      status: statusLabel(member.statusId, statuses),
    })),
    more: moreOf(pages),
  };
}

function moreOf(pages: MemberPages): MoreMembers {
  if (pages.isFetchNextPageError) {
    return "failed";
  }
  if (pages.isFetchingNextPage) {
    return "loading";
  }
  return pages.hasNextPage ? "available" : "none";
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
