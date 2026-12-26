import {
  completionItems,
  problemNotes,
  type SearchCompletion,
  type SearchProblem,
} from "../../../../core/i18n/public-api/search-labels";
import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { HighlightRange } from "../../../../design-system/atoms/highlighted-text/atom-highlighted-text.tsx";
import type { QueryMark } from "../../../../design-system/atoms/query-input/atom-query-input.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomSelect } from "../../../../design-system/atoms/select/atom-select.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTitleMessage } from "../../../../design-system/molecules/title-message/mol-title-message.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgDangerZone } from "../../../../design-system/organisms/danger-zone/org-danger-zone.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import type { EditDialogPresentationRole } from "../../../../design-system/organisms/edit-dialog/roles/edit-dialog-presentation-role.ts";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgItemList } from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateMasterDetail } from "../../../../design-system/templates/master-detail/template-master-detail.tsx";
import { membersMessages } from "../messages/members-messages";
import type { FilterMenuSection } from "../../../../design-system/organisms/filter-menu/org-filter-menu.tsx";
import {
  OrgSearchFilter,
  type SearchFilterFilter,
} from "../../../../design-system/organisms/search-filter/org-search-filter.tsx";

/**
 * A status as a list shows it: a name, or none.
 */
export type StatusLabel =
  | { readonly kind: "none" }
  | { readonly kind: "unknown" }
  | { readonly kind: "status"; readonly name: string };

/**
 * The account linked to a member: none, one whose name is not known, or
 * one with its name and e-mail address.
 */
export type AccountLabel =
  | { readonly kind: "none" }
  | { readonly kind: "linked" }
  | { readonly kind: "account"; readonly name: string; readonly email: string };

/**
 * An option of the account popup: no account, or an account.
 */
export type AccountChoiceOption =
  | { readonly kind: "none"; readonly value: string }
  | {
      readonly kind: "account";
      readonly value: string;
      readonly name: string;
      readonly email: string;
    };

/**
 * A change that went wrong and stays in place until the next one:
 * refused by the server, or failed.
 */
export type ChangeNotice =
  | "none"
  | "refused"
  | "account-needs-member"
  | "failed";

/**
 * The success toast of the last change that was done: what it did, and a
 * key that is new for every success.
 */
export type ChangeToast =
  | { readonly kind: "none" }
  | { readonly kind: "saved" | "deleted"; readonly key: number };

/**
 * Whether the buttons that change data can be pressed, or a change is
 * still running.
 */
export type BusyState = ButtonState;

/**
 * Whether a field is accepted before sending: filled where it must be,
 * not too long, and in the form its feature expects.
 */
export type FieldProblem = "none" | "missing" | "too-long" | "invalid";

/**
 * A stored value, or nothing yet.
 */
export type FieldValue =
  | { readonly kind: "empty" }
  | { readonly kind: "value"; readonly text: string };

/**
 * The member list: loading, failed, empty while the association has no
 * members, nothing found for the query, invalid while the query has
 * problems (PRD 011 shows them instead of results), or the members found
 * with their status and the parts of the name that matched; guesses is
 * "some" when any of them is only written or sounds like the query.
 * more says whether further members can be loaded.
 */
export type MemberListState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "empty" }
  | { readonly kind: "nothing-found" }
  | { readonly kind: "invalid" }
  | {
      readonly kind: "loaded";
      readonly members: readonly FoundMemberItem[];
      readonly guesses: Guesses;
      readonly more: MoreMembers;
    };

/**
 * Whether the list holds members found only because their names are
 * written or sound like the query, which it then says once.
 */
export type Guesses = "none" | "some";

/**
 * A member in the list: the full name with the parts that matched, which
 * are only a guess with isGuess, and the status today.
 */
export type FoundMemberItem = {
  readonly id: string;
  readonly name: string;
  readonly highlights: readonly HighlightRange[];
  readonly isGuess: boolean;
  readonly status: StatusLabel;
};

/**
 * Whether the list can load further members: none, available, loading,
 * or failed, which offers to try again.
 */
export type MoreMembers = "none" | "available" | "loading" | "failed";

/**
 * The search field above the list: the query as typed, its marks, and
 * the general hint with the address of the same query in the global
 * search, for a part the view does not allow or a problem.
 */
export type MemberSearchField = {
  readonly query: string;
  readonly marks: readonly QueryMark[];
  readonly problems: readonly SearchProblem[];
  readonly globalHref: string;
  readonly completions: readonly SearchCompletion[];
};

/**
 * The fields other features keep about the member, one group each.
 */
export type FieldGroupsState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | {
      readonly kind: "loaded";
      readonly groups: readonly {
        readonly key: string;
        readonly title: string;
        readonly rows: readonly {
          readonly label: string;
          readonly value: FieldValue;
        }[];
        readonly links: readonly {
          readonly label: string;
          readonly href: string;
        }[];
      }[];
    };

/**
 * The details: nothing chosen, loading, failed, or the member's data
 * record: names, status history, and the fields of other features.
 */
export type MemberDetailState =
  | { readonly kind: "none" }
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | {
      readonly kind: "existing";
      readonly id: string;
      readonly title: string;
      readonly firstName: string;
      readonly lastName: string;
      /** The member's current status. */
      readonly status: StatusLabel;
      readonly history: readonly {
        readonly id: string;
        readonly status: StatusLabel;
        readonly since: string;
      }[];
      readonly canManageStatusChanges: boolean;
      readonly leftAt: DateValue;
      readonly diedAt: DateValue;
      readonly account: AccountLabel;
      readonly fieldGroups: FieldGroupsState;
    };

/**
 * A day, YYYY-MM-DD, or none.
 */
export type DateValue =
  | { readonly kind: "empty" }
  | { readonly kind: "date"; readonly date: string };

/**
 * The names of a new or existing member as typed.
 */
export type MemberNameForm = {
  readonly firstName: string;
  readonly lastName: string;
  readonly problem: FieldProblem;
};

/**
 * A status and the day it takes effect, as typed.
 */
export type MemberStatusForm = {
  readonly statusOptions: readonly {
    readonly value: string;
    readonly label: string;
  }[];
  readonly statusId: string;
  readonly since: string;
  readonly sinceProblem: FieldProblem;
};

/**
 * The popup that is open: none, the names and first status of a new
 * member, the names of the chosen member, a status change, or the fields
 * of one feature.
 */
export type MemberDialogState =
  | { readonly kind: "none" }
  | {
      readonly kind: "create";
      readonly form: MemberNameForm;
      readonly status: MemberStatusForm;
    }
  | { readonly kind: "rename"; readonly form: MemberNameForm }
  | ({
      readonly kind: "status";
      /** Whether it records a new change or corrects a recorded one. */
      readonly mode: "new" | "correct";
      /** False for the only change: a member keeps at least one. */
      readonly canRemove: boolean;
    } & MemberStatusForm)
  | {
      readonly kind: "fields";
      readonly title: string;
      readonly presentation: EditDialogPresentationRole;
      readonly fields: readonly {
        readonly key: string;
        readonly label: string;
        readonly value: string;
        readonly hint: string | undefined;
        readonly problem: FieldProblem;
      }[];
    }
  | {
      readonly kind: "account";
      /**
       * No account, then the accounts that can be linked, not those of
       * other members.
       */
      readonly choices: readonly AccountChoiceOption[];
      readonly accountId: string;
    }
  /** The days the member left and died as typed; empty clears one. */
  | {
      readonly kind: "dates";
      readonly leftAt: string;
      readonly diedAt: string;
      readonly leftAtProblem: FieldProblem;
      readonly diedAtProblem: FieldProblem;
    }
  /** Asks before the chosen member is deleted. */
  | { readonly kind: "delete"; readonly name: string }
  /** Asks before a recorded status change is removed. */
  | {
      readonly kind: "remove-status";
      readonly status: StatusLabel;
      readonly since: string;
    };

/**
 * The order the sort menu shows, as read from the query: by name, by
 * status, or custom for a sort it lacks, such as sort:name-ab. The name
 * order is the default.
 */
export type MemberFilter = {
  readonly sort: "name" | "status" | "custom";
};

/** The status option's ID of members without a status. */
export const NO_STATUS = "none";

/**
 * The status section of the filter, without its title: every status and
 * NO_STATUS, which the view names, and, for a status filter the menu
 * cannot show, such as -status:Fux, one option with its text. It reads
 * and writes the query.
 */
export type MemberStatusSection = Omit<
  Extract<FilterMenuSection, { kind: "multi" }>,
  "title" | "options"
> & {
  readonly options: readonly {
    readonly id: string;
    readonly label: string;
    /** none for members without a status, named for any other option. */
    readonly kind: "named" | "none";
  }[];
};

/** What the search suggests: a status to filter by. */
export type MemberSuggestion = {
  readonly id: string;
  readonly label: string;
  readonly onSelect: () => void;
};

/** What the member administration shows. */
export type MembersState = {
  readonly search: MemberSearchField;
  readonly suggestions: readonly MemberSuggestion[];
  /** The status section once the statuses are known, else none. */
  readonly statusSections: readonly MemberStatusSection[];
  readonly list: MemberListState;
  readonly filter: MemberFilter;
  readonly selectedId: string | undefined;
  readonly detail: MemberDetailState;
  readonly dialog: MemberDialogState;
  /** A change that went wrong, shown in the open popup or on the page. */
  readonly notice: ChangeNotice;
  readonly toast: ChangeToast;
  readonly busy: BusyState;
};

type Messages = (typeof membersMessages)["de-DE"];

type Props = {
  state: MembersState;
  /** The address of a member's profile page. */
  profileHref: (memberId: string) => string;
  onSelect: (id: string) => void;
  onDetailClose: () => void;
  /** The query as typed; the address keeps it. */
  onQueryChange: (query: string) => void;
  /** The user is done typing, so a filter typed last becomes a tag. */
  onQueryCommit: () => void;
  onSortChange: (sort: "name" | "status") => void;
  onFilterReset: () => void;
  onLoadMore: () => void;
  onCreate: () => void;
  onEditNames: () => void;
  onDelete: () => void;
  onAddStatusChange: () => void;
  onEditStatusChange: (changeId: string) => void;
  onRemoveStatusChange: (changeId: string) => void;
  /** Asks before the status change being corrected is removed. */
  onRemoveCorrectedStatusChange: () => void;
  onEditFields: (groupKey: string) => void;
  onEditDates: () => void;
  onLeftAtChange: (leftAt: string) => void;
  onDiedAtChange: (diedAt: string) => void;
  onEditAccount: () => void;
  onAccountChange: (accountId: string) => void;
  onFirstNameChange: (value: string) => void;
  onLastNameChange: (value: string) => void;
  onStatusChange: (statusId: string) => void;
  onSinceChange: (since: string) => void;
  onFieldChange: (key: string, value: string) => void;
  onDialogSubmit: () => void;
  onDialogClose: () => void;
};

/**
 * The members next to the data record of the chosen one: its names, its
 * status history, and the fields other features keep about it, each shown
 * read-only and edited in a popup.
 */
export function MembersView(props: Props): ReactElement {
  const messages = useMessages(membersMessages);
  return (
    <TemplateMasterDetail
      navigation={
        <OrgPageHeader
          title={messages.members.list}
          description={messages.members.description}
          primaryAction={{
            label: messages.members.create,
            onPress: props.onCreate,
          }}
        />
      }
      masterToolbar={
        <OrgSearchFilter
          search={{
            label: messages.members.search,
            shortcutLabels: messages.search.shortcut,
            placeholder: messages.members.searchExample,
            query: props.state.search.query,
            onQueryChange: props.onQueryChange,
            onCommit: props.onQueryCommit,
            marks: props.state.search.marks,
            problems: problemNotes(
              props.state.search.problems,
              messages.search,
              props.state.search.globalHref,
            ),
            suggestions: {
              label: messages.search.suggestions,
              items: [
                ...completionItems(
                  props.state.search.completions,
                  messages.search,
                ),
                ...props.state.suggestions.map((suggestion) => ({
                  ...suggestion,
                  group: messages.search.filterBy(messages.members.status),
                })),
              ],
            },
          }}
          filter={memberFilter(props, messages)}
        />
      }
      master={memberList(props, messages)}
      detail={
        <>
          {pageNotice(props.state, messages)}
          {detail(props, messages)}
        </>
      }
      narrowPanel={{
        isOpen: props.state.selectedId !== undefined,
        title: messages.members.list,
        closeLabel: messages.members.backToList,
        onClose: props.onDetailClose,
      }}
      overlays={
        <>
          {dialog(props, messages)}
          <AtomToast state={toastState(props.state.toast, messages)} />
        </>
      }
    />
  );
}

function memberList(props: Props, messages: Messages): ReactNode {
  const state = props.state;
  switch (state.list.kind) {
    case "loading":
      return (
        <OrgItemList
          label={messages.members.list}
          emptyText={messages.members.empty}
          items={[]}
          loadingLabel={messages.common.loading}
        />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "empty":
      return (
        <OrgEmptyState
          glyph={glyphs.info}
          title={messages.members.empty}
          message={messages.members.emptyMessage}
          action={{ label: messages.members.create, onPress: props.onCreate }}
        />
      );
    case "nothing-found":
      return (
        <OrgItemList
          label={messages.members.list}
          emptyText={messages.members.nothingFound}
          items={[]}
        />
      );
    case "invalid":
      return (
        <OrgItemList
          label={messages.members.list}
          emptyText={messages.members.queryInvalid}
          items={[]}
        />
      );
    case "loaded":
      return (
        <>
          {guessesNotice(state.list.guesses, messages)}
          <OrgItemList
            label={messages.members.list}
            emptyText={messages.members.nothingFound}
            items={state.list.members.map((member) => ({
              id: member.id,
              label: member.name,
              highlights: member.highlights,
              isGuess: member.isGuess,
              badges: [statusBadge(member.status, messages)],
            }))}
            selectedId={state.selectedId}
            onSelect={props.onSelect}
          />
          {moreControls(state.list.more, messages, props.onLoadMore)}
        </>
      );
  }
}

function guessesNotice(
  guesses: Guesses,
  messages: Messages,
): ReactElement | undefined {
  switch (guesses) {
    case "none":
      return undefined;
    case "some":
      return <MolNotice tone="info" text={messages.members.guessesFound} />;
  }
}

function moreControls(
  more: MoreMembers,
  messages: Messages,
  onLoadMore: () => void,
): ReactElement | undefined {
  const button = (state: ButtonState): ReactElement => (
    <AtomButton
      label={messages.members.loadMore}
      appearance="secondary"
      state={state}
      onPress={onLoadMore}
    />
  );
  switch (more) {
    case "none":
      return undefined;
    case "available":
      return button("enabled");
    case "loading":
      return button("pending");
    case "failed":
      return (
        <>
          <MolNotice tone="danger" text={messages.members.loadMoreFailed} />
          {button("enabled")}
        </>
      );
  }
}

const CUSTOM = "custom";

function memberFilter(props: Props, messages: Messages): SearchFilterFilter {
  const filter = props.state.filter;
  const sorts = ["name", "status"] as const;
  return {
    ...messages.search.filter,
    sections: [
      ...props.state.statusSections.map((section) => ({
        ...section,
        title: messages.members.status,
        options: section.options.map((option) =>
          statusOption(option, messages),
        ),
      })),
      {
        kind: "single",
        id: "sort",
        title: messages.members.sort,
        selectedId: filter.sort,
        defaultId: "name",
        options: [
          ...sorts.map((sort) => ({
            id: sort,
            label: sortLabel(sort, messages),
            onSelect: () => props.onSortChange(sort),
          })),
          ...customSortOption(filter.sort, messages),
        ],
      },
    ],
    reset: { label: messages.search.reset, onReset: props.onFilterReset },
  };
}

// Members without a status get the option's name here; the query calls
// them status:keiner.
function statusOption(
  option: MemberStatusSection["options"][number],
  messages: Messages,
): { id: string; label: string } {
  switch (option.kind) {
    case "none":
      return { id: option.id, label: messages.members.noStatus };
    case "named":
      return { id: option.id, label: option.label };
  }
}

function customSortOption(
  sort: MemberFilter["sort"],
  messages: Messages,
): readonly { id: string; label: string; onSelect: () => void }[] {
  switch (sort) {
    case "name":
    case "status":
      return [];
    case "custom":
      return [{ id: CUSTOM, label: messages.members.custom, onSelect: noop }];
  }
}

function noop(): void {}

function sortLabel(sort: "name" | "status", messages: Messages): string {
  switch (sort) {
    case "name":
      return messages.members.byName;
    case "status":
      return messages.members.byStatus;
  }
}

function detail(props: Props, messages: Messages): ReactNode {
  const state = props.state;
  switch (state.detail.kind) {
    case "none":
      return (
        <OrgEmptyState
          glyph={glyphs.info}
          title={messages.common.nothingSelectedTitle}
          message={messages.common.nothingSelectedMessage}
        />
      );
    case "loading":
      return (
        <>
          <AtomSkeleton shape="line" label={messages.common.loading} />
          <AtomSkeleton shape="block" />
          <AtomSkeleton shape="block" />
        </>
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "existing": {
      const canManage = state.detail.canManageStatusChanges;
      const history = state.detail.history;
      return (
        <>
          <MolTitleMessage
            title={state.detail.title}
            message={accountText(state.detail.account, messages)}
            badges={[statusBadge(state.detail.status, messages)]}
          />
          <OrgDataSection
            title={messages.members.names}
            rows={[
              {
                label: messages.members.firstName,
                value: state.detail.firstName,
              },
              {
                label: messages.members.lastName,
                value: state.detail.lastName,
              },
            ]}
            links={[
              {
                label: messages.members.openProfile,
                href: props.profileHref(state.detail.id),
              },
            ]}
            action={{ label: messages.common.edit, onPress: props.onEditNames }}
          />
          <OrgDataSection
            title={messages.members.history}
            rows={[]}
            action={allowed(state.detail.canManageStatusChanges, {
              label: messages.members.addStatus,
              onPress: props.onAddStatusChange,
            })}
          />
          <OrgItemList
            label={messages.members.history}
            emptyText={messages.members.historyEmpty}
            items={state.detail.history.map((change) => {
              const label = messages.members.since(
                statusText(change.status, messages),
                change.since,
              );
              return {
                id: change.id,
                label,
                actions: allowed(canManage, {
                  label: messages.members.changeActions(label),
                  groups: [
                    [
                      {
                        id: messages.common.edit,
                        label: messages.common.edit,
                        onAction: () => props.onEditStatusChange(change.id),
                      },
                    ],
                    // A member keeps at least one status change.
                    ...removeGroups(
                      history.length > 1,
                      () => props.onRemoveStatusChange(change.id),
                      messages,
                    ),
                  ],
                }),
              };
            })}
          />
          <OrgDataSection
            title={messages.members.departure}
            rows={[
              {
                label: messages.members.leftAt,
                value: dateText(state.detail.leftAt, messages),
              },
              {
                label: messages.members.diedAt,
                value: dateText(state.detail.diedAt, messages),
              },
            ]}
            action={{ label: messages.common.edit, onPress: props.onEditDates }}
          />
          <OrgDataSection
            title={messages.members.account}
            rows={[
              {
                label: messages.members.accountLabel,
                value: accountText(state.detail.account, messages),
              },
            ]}
            action={{
              label: messages.common.edit,
              onPress: props.onEditAccount,
            }}
          />
          {fieldGroups(state.detail.fieldGroups, props, messages)}
          <OrgDangerZone
            title={messages.common.dangerZone}
            rows={[
              {
                title: messages.members.delete,
                description: messages.members.deleteHint,
                action: {
                  label: messages.common.delete,
                  onPress: props.onDelete,
                  state: state.busy,
                },
              },
            ]}
          />
        </>
      );
    }
  }
}

function fieldGroups(
  groups: FieldGroupsState,
  props: Props,
  messages: Messages,
): ReactNode {
  switch (groups.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.common.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "loaded":
      return groups.groups.map((group) => (
        <OrgDataSection
          key={group.key}
          title={group.title}
          rows={group.rows.map((row) => ({
            label: row.label,
            value: valueText(row.value, messages),
          }))}
          links={group.links}
          action={{
            label: messages.common.edit,
            onPress: () => props.onEditFields(group.key),
          }}
        />
      ));
  }
}

function dialog(props: Props, messages: Messages): ReactNode {
  const state = props.state;
  const common = {
    isOpen: true,
    notice: changeNotice(state.notice, messages),
    submitLabel: messages.common.save,
    cancelLabel: messages.common.cancel,
    submitState: state.busy,
    onSubmit: props.onDialogSubmit,
    onClose: props.onDialogClose,
  };
  switch (state.dialog.kind) {
    case "none":
      return null;
    case "create":
      return (
        <OrgEditDialog
          {...common}
          title={messages.members.newTitle}
          fields={
            <>
              {nameFields(state.dialog.form, props, messages)}
              {statusFields(state.dialog.status, props, messages)}
            </>
          }
        />
      );
    case "rename":
      return (
        <OrgEditDialog
          {...common}
          title={messages.members.editNames}
          fields={nameFields(state.dialog.form, props, messages)}
        />
      );
    case "status":
      return (
        <OrgEditDialog
          {...common}
          title={statusTitle(state.dialog.mode, messages)}
          deleteAction={allowed(
            state.dialog.canRemove,
            statusDeleteAction(state.dialog.mode, props, messages),
          )}
          fields={statusFields(state.dialog, props, messages)}
        />
      );
    case "fields":
      return (
        <OrgEditDialog
          {...common}
          title={messages.members.editGroup(state.dialog.title)}
          presentation={state.dialog.presentation}
          notice={fieldsNotice(state.notice, messages)}
          fields={state.dialog.fields.map((field) => (
            <MolTextField
              key={field.key}
              label={field.label}
              value={field.value}
              hint={field.hint}
              autoComplete="off"
              onChange={(value) => props.onFieldChange(field.key, value)}
              error={fieldError(field.problem, messages)}
            />
          ))}
        />
      );
    case "account":
      return (
        <OrgEditDialog
          {...common}
          title={messages.members.editAccount}
          notice={accountNotice(state.notice, messages)}
          fields={
            <AtomSelect
              label={messages.members.accountLabel}
              value={state.dialog.accountId}
              options={state.dialog.choices.map((choice) => ({
                value: choice.value,
                label: choiceText(choice, messages),
              }))}
              onChange={props.onAccountChange}
            />
          }
        />
      );
    case "dates":
      return (
        <OrgEditDialog
          {...common}
          title={messages.members.editDeparture}
          fields={
            <>
              <MolTextField
                label={messages.members.leftAtLabel}
                value={state.dialog.leftAt}
                hint={messages.members.departureHint}
                onChange={props.onLeftAtChange}
                error={fieldError(state.dialog.leftAtProblem, messages)}
              />
              <MolTextField
                label={messages.members.diedAtLabel}
                value={state.dialog.diedAt}
                hint={messages.members.departureHint}
                onChange={props.onDiedAtChange}
                error={fieldError(state.dialog.diedAtProblem, messages)}
              />
            </>
          }
        />
      );
    case "delete":
      return (
        <OrgConfirmDialog
          isOpen={true}
          title={messages.members.deleteTitle}
          description={messages.members.deleteConsequence(state.dialog.name)}
          confirmLabel={messages.common.delete}
          cancelLabel={messages.common.cancel}
          confirmState={state.busy}
          onConfirm={props.onDialogSubmit}
          onClose={props.onDialogClose}
        />
      );
    case "remove-status":
      return (
        <OrgConfirmDialog
          isOpen={true}
          title={messages.members.removeStatusTitle}
          description={messages.members.removeStatusConsequence(
            messages.members.since(
              statusText(state.dialog.status, messages),
              state.dialog.since,
            ),
          )}
          confirmLabel={messages.common.remove}
          cancelLabel={messages.common.cancel}
          confirmState={state.busy}
          onConfirm={props.onDialogSubmit}
          onClose={props.onDialogClose}
        />
      );
  }
}

function nameFields(
  form: MemberNameForm,
  props: Props,
  messages: Messages,
): ReactNode {
  return (
    <>
      <MolTextField
        label={messages.members.firstName}
        value={form.firstName}
        onChange={props.onFirstNameChange}
        autoComplete="off"
        isRequired={true}
        error={fieldError(form.problem, messages)}
      />
      <MolTextField
        label={messages.members.lastName}
        value={form.lastName}
        onChange={props.onLastNameChange}
        autoComplete="off"
        isRequired={true}
        error={fieldError(form.problem, messages)}
      />
    </>
  );
}

function statusText(status: StatusLabel, messages: Messages): string {
  switch (status.kind) {
    case "none":
      return messages.members.noStatus;
    case "unknown":
      return messages.members.unknownStatus;
    case "status":
      return status.name;
  }
}

function statusBadge(
  status: StatusLabel,
  messages: Messages,
): { label: string; tone: "neutral" | "warning" | "primary" } {
  switch (status.kind) {
    case "none":
      return { label: messages.members.noStatus, tone: "neutral" };
    case "unknown":
      return { label: messages.members.unknownStatus, tone: "warning" };
    case "status":
      return { label: status.name, tone: "primary" };
  }
}

function choiceText(choice: AccountChoiceOption, messages: Messages): string {
  switch (choice.kind) {
    case "none":
      return messages.members.noAccount;
    case "account":
      return messages.members.accountOption(choice.name, choice.email);
  }
}

function dateText(value: DateValue, messages: Messages): string {
  switch (value.kind) {
    case "empty":
      return messages.members.emptyValue;
    case "date":
      return value.date;
  }
}

function accountText(account: AccountLabel, messages: Messages): string {
  switch (account.kind) {
    case "none":
      return messages.members.noAccount;
    case "linked":
      return messages.members.linkedAccount;
    case "account":
      return messages.members.accountOption(account.name, account.email);
  }
}

function valueText(value: FieldValue, messages: Messages): string {
  switch (value.kind) {
    case "empty":
      return messages.members.emptyValue;
    case "value":
      return value.text;
  }
}

/**
 * Refusals and failures of an edit popup appear in it; those of a
 * confirmation, which closes, and of other changes appear on the page.
 */
function pageNotice(state: MembersState, messages: Messages): ReactNode {
  switch (state.dialog.kind) {
    case "none":
    case "delete":
    case "remove-status":
      return changeNotice(state.notice, messages);
    case "create":
    case "rename":
    case "status":
    case "fields":
    case "account":
      return null;
  }
}

function changeNotice(notice: ChangeNotice, messages: Messages): ReactNode {
  switch (notice) {
    case "none":
      return null;
    case "refused":
      return <MolNotice tone="danger" text={messages.common.refused} />;
    case "account-needs-member":
      return (
        <MolNotice tone="danger" text={messages.common.accountNeedsMember} />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.common.failed} />;
  }
}

/**
 * In the popup of another feature's fields, a refusal means that feature
 * refused a value, not that the member is gone.
 */
function fieldsNotice(notice: ChangeNotice, messages: Messages): ReactNode {
  switch (notice) {
    case "refused":
      return <MolNotice tone="danger" text={messages.members.fieldsRefused} />;
    case "none":
    case "account-needs-member":
    case "failed":
      return changeNotice(notice, messages);
  }
}

/**
 * In the account popup, a refusal means the account is taken or gone.
 */
function accountNotice(notice: ChangeNotice, messages: Messages): ReactNode {
  switch (notice) {
    case "refused":
      return <MolNotice tone="danger" text={messages.members.accountRefused} />;
    case "none":
    case "account-needs-member":
    case "failed":
      return changeNotice(notice, messages);
  }
}

function fieldError(
  problem: FieldProblem,
  messages: Messages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "missing":
      return messages.members.fieldMissing;
    case "too-long":
      return messages.members.fieldTooLong;
    case "invalid":
      return messages.members.fieldInvalid;
  }
}

/**
 * The action if the server says the caller may use it, so the view offers
 * no button that would only be refused.
 */
function allowed<Action>(
  isAllowed: boolean,
  action: Action,
): Action | undefined {
  switch (isAllowed) {
    case true:
      return action;
    case false:
      return undefined;
  }
}

function removeGroups(
  isRemovable: boolean,
  onRemove: () => void,
  messages: Messages,
): readonly (readonly {
  readonly id: string;
  readonly label: string;
  readonly onAction: () => void;
  readonly appearance: "danger";
}[])[] {
  switch (isRemovable) {
    case true:
      return [
        [
          {
            id: messages.common.remove,
            label: messages.common.remove,
            onAction: onRemove,
            appearance: "danger",
          },
        ],
      ];
    case false:
      return [];
  }
}

function statusFields(
  form: MemberStatusForm,
  props: Props,
  messages: Messages,
): ReactNode {
  return (
    <>
      <AtomSelect
        label={messages.members.status}
        value={form.statusId}
        options={form.statusOptions}
        onChange={props.onStatusChange}
      />
      <MolTextField
        label={messages.members.sinceLabel}
        value={form.since}
        onChange={props.onSinceChange}
        isRequired={true}
        error={fieldError(form.sinceProblem, messages)}
      />
    </>
  );
}

function statusDeleteAction(
  mode: "new" | "correct",
  props: Props,
  messages: Messages,
): { label: string; onPress: () => void } | undefined {
  switch (mode) {
    case "new":
      return undefined;
    case "correct":
      return {
        label: messages.common.remove,
        onPress: props.onRemoveCorrectedStatusChange,
      };
  }
}

function statusTitle(mode: "new" | "correct", messages: Messages): string {
  switch (mode) {
    case "new":
      return messages.members.addStatusTitle;
    case "correct":
      return messages.members.editStatusTitle;
  }
}

/**
 * The toast of the last success, worded for what it did.
 */
export function toastState(toast: ChangeToast, messages: Messages): ToastState {
  switch (toast.kind) {
    case "none":
      return { status: "none" };
    case "saved":
      return {
        status: "shown",
        key: String(toast.key),
        message: messages.common.saved,
      };
    case "deleted":
      return {
        status: "shown",
        key: String(toast.key),
        message: messages.common.deleted,
      };
  }
}
