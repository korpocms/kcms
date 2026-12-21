import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomSelect } from "../../../../design-system/atoms/select/atom-select.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgItemList } from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import { TemplateMasterDetail } from "../../../../design-system/templates/master-detail/template-master-detail.tsx";
import { membersMessages } from "../messages/members-messages";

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
 * What the last change brought.
 */
export type ChangeNotice = "none" | "saved" | "refused" | "failed";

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
 * The member list: loading, failed, or the members with their status.
 */
export type MemberListState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | {
      readonly kind: "loaded";
      readonly members: readonly {
        readonly id: string;
        readonly name: string;
        readonly status: StatusLabel;
      }[];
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
      readonly title: string;
      readonly firstName: string;
      readonly lastName: string;
      readonly history: readonly {
        readonly id: string;
        readonly status: StatusLabel;
        readonly since: string;
      }[];
      readonly canManageStatusChanges: boolean;
      readonly account: AccountLabel;
      readonly fieldGroups: FieldGroupsState;
    };

/**
 * The names of a new or existing member as typed.
 */
export type MemberNameForm = {
  readonly firstName: string;
  readonly lastName: string;
  readonly problem: FieldProblem;
};

/**
 * The popup that is open: none, the names of a new or of the chosen
 * member, a new status change, or the fields of one feature.
 */
export type MemberDialogState =
  | { readonly kind: "none" }
  | { readonly kind: "create"; readonly form: MemberNameForm }
  | { readonly kind: "rename"; readonly form: MemberNameForm }
  | {
      readonly kind: "status";
      /** Whether it records a new change or corrects a recorded one. */
      readonly mode: "new" | "correct";
      readonly statusOptions: readonly {
        readonly value: string;
        readonly label: string;
      }[];
      readonly statusId: string;
      readonly since: string;
      readonly sinceProblem: FieldProblem;
    }
  | {
      readonly kind: "fields";
      readonly title: string;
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
    };

/**
 * What the member administration shows.
 */
export type MembersState = {
  readonly list: MemberListState;
  readonly selectedId: string | undefined;
  readonly detail: MemberDetailState;
  readonly dialog: MemberDialogState;
  /** How the last change ended, shown in the open popup or on the page. */
  readonly notice: ChangeNotice;
  readonly busy: BusyState;
};

type Messages = (typeof membersMessages)["de-DE"];

type Props = {
  state: MembersState;
  navigation: ReactNode;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onEditNames: () => void;
  onDelete: () => void;
  onAddStatusChange: () => void;
  onEditStatusChange: (changeId: string) => void;
  onRemoveStatusChange: (changeId: string) => void;
  onEditFields: (groupKey: string) => void;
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
      navigation={props.navigation}
      master={
        <>
          <AtomButton
            label={messages.members.create}
            appearance="secondary"
            onPress={props.onCreate}
          />
          {memberList(props.state, messages, props.onSelect)}
        </>
      }
      detail={
        <>
          {pageNotice(props.state, messages)}
          {detail(props, messages)}
          {dialog(props, messages)}
        </>
      }
    />
  );
}

function memberList(
  state: MembersState,
  messages: Messages,
  onSelect: (id: string) => void,
): ReactNode {
  switch (state.list.kind) {
    case "loading":
      return <AtomText text={messages.common.loading} font="body" />;
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "loaded":
      return (
        <OrgItemList
          label={messages.members.list}
          emptyText={messages.members.empty}
          items={state.list.members.map((member) => ({
            id: member.id,
            label: member.name,
            detail: statusText(member.status, messages),
          }))}
          selectedId={state.selectedId}
          onSelect={onSelect}
        />
      );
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
      return <AtomText text={messages.common.loading} font="body" />;
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "existing":
      return (
        <>
          <AtomText text={state.detail.title} font="title" element="h1" />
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
            items={state.detail.history.map((change) => ({
              id: change.id,
              label: messages.members.since(
                statusText(change.status, messages),
                change.since,
              ),
            }))}
            action={allowed(state.detail.canManageStatusChanges, {
              label: messages.common.edit,
              onPress: props.onEditStatusChange,
            })}
            secondaryAction={allowed(state.detail.canManageStatusChanges, {
              label: messages.common.remove,
              onPress: props.onRemoveStatusChange,
            })}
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
          <AtomButton
            label={messages.members.delete}
            appearance="danger"
            state={state.busy}
            onPress={props.onDelete}
          />
        </>
      );
  }
}

function fieldGroups(
  groups: FieldGroupsState,
  props: Props,
  messages: Messages,
): ReactNode {
  switch (groups.kind) {
    case "loading":
      return <AtomText text={messages.common.loading} font="body" />;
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
          fields={nameFields(state.dialog.form, props, messages)}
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
          fields={
            <>
              <AtomSelect
                label={messages.members.status}
                value={state.dialog.statusId}
                options={state.dialog.statusOptions}
                onChange={props.onStatusChange}
              />
              <MolTextField
                label={messages.members.sinceLabel}
                value={state.dialog.since}
                onChange={props.onSinceChange}
                isRequired={true}
                error={fieldError(state.dialog.sinceProblem, messages)}
              />
            </>
          }
        />
      );
    case "fields":
      return (
        <OrgEditDialog
          {...common}
          title={messages.members.editGroup(state.dialog.title)}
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

function choiceText(choice: AccountChoiceOption, messages: Messages): string {
  switch (choice.kind) {
    case "none":
      return messages.members.noAccount;
    case "account":
      return messages.members.accountOption(choice.name, choice.email);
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
 * The page shows only that a change was saved; refusals and failures
 * appear in the popup that caused them.
 */
function pageNotice(state: MembersState, messages: Messages): ReactNode {
  switch (state.dialog.kind) {
    case "none":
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
    case "saved":
      return <MolNotice tone="info" text={messages.common.saved} />;
    case "refused":
      return <MolNotice tone="danger" text={messages.common.refused} />;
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
    case "saved":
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
    case "saved":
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

function statusTitle(mode: "new" | "correct", messages: Messages): string {
  switch (mode) {
    case "new":
      return messages.members.addStatusTitle;
    case "correct":
      return messages.members.editStatusTitle;
  }
}
