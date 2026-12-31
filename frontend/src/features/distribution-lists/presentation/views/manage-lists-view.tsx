import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomBadge } from "../../../../design-system/atoms/badge/atom-badge.tsx";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import {
  AtomSelect,
  type SelectOption,
} from "../../../../design-system/atoms/select/atom-select.tsx";
import type { TableColumn } from "../../../../design-system/atoms/table/atom-table.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolCheckboxField } from "../../../../design-system/molecules/checkbox-field/mol-checkbox-field.tsx";
import { MolCheckboxGroup } from "../../../../design-system/molecules/checkbox-group/mol-checkbox-group.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolSearchField } from "../../../../design-system/molecules/search-field/mol-search-field.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgDataTable } from "../../../../design-system/organisms/data-table/org-data-table.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import {
  type ItemListItem,
  OrgItemList,
} from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import {
  OrgRecordPanel,
  type RecordPanelMenu,
} from "../../../../design-system/organisms/record-panel/org-record-panel.tsx";
import {
  OrgRemovableRows,
  type RemovableRowItem,
} from "../../../../design-system/organisms/removable-rows/org-removable-rows.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { distributionListsMessages } from "../messages/distribution-lists-messages";

/** Text that may be missing, such as the description. */
export type MaybeText =
  | { readonly kind: "empty" }
  | { readonly kind: "text"; readonly text: string };

/**
 * The rule for a status, from the firmest to never: always on the
 * Verteiler, unless the member left, if they joined, if added by hand.
 */
export type RuleChoice = "always" | "opt_out" | "opt_in" | "by_hand" | "never";

/** Whether members see the Verteiler in their profile. */
export type ProfileVisibility = "shown" | "hidden";

/** A Verteiler in the list. */
export type ManageListsRow = {
  readonly id: string;
  readonly name: string;
  readonly description: MaybeText;
  readonly profile: ProfileVisibility;
  readonly memberCount: number;
};

/** The list: loading, failed, empty, or the Verteiler by name. */
export type ManageListsList =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "empty" }
  | { readonly kind: "loaded"; readonly rows: readonly ManageListsRow[] };

/** The rule for one status. */
export type StatusRuleRow = {
  readonly statusId: string;
  readonly name: string;
  readonly rule: RuleChoice;
};

/** A rule for a position: any but never, which would add nobody. */
export type PositionRuleChoice = Exclude<RuleChoice, "never">;

/** The rule of the chosen Verteiler for one position. */
export type PositionRuleEntry = {
  readonly positionId: string;
  readonly name: string;
  readonly rule: PositionRuleChoice;
};

/** A position that can have a rule. */
export type PositionOption = {
  readonly id: string;
  readonly name: string;
};

/**
 * A rule for a position in the editor. key stays with the row while its
 * position changes and others come and go.
 */
export type PositionRuleRow = {
  readonly key: string;
  readonly positionId: string;
  readonly rule: PositionRuleChoice;
};

/**
 * Why a member is on the Verteiler: the rule of the named status or
 * position, their own choice, or because someone added them.
 */
export type MemberReason =
  | { readonly kind: "status" | "position"; readonly name: string }
  | { readonly kind: "own_choice" | "by_hand" };

/** Whether the user can remove a member, and whether a change is running. */
export type MemberRemoval = "none" | "offered" | "busy";

/** A member on the chosen Verteiler. */
export type ManageListsMember = {
  readonly id: string;
  readonly name: string;
  readonly status: MaybeText;
  readonly reason: MemberReason;
  readonly removal: MemberRemoval;
};

/** The members on the chosen Verteiler, a long list only in part. */
export type ManageListsMembers =
  | { readonly kind: "empty" }
  | {
      readonly kind: "some";
      readonly rows: readonly ManageListsMember[];
      readonly more: "none" | "available";
    };

/**
 * Whether the user can add members by hand: not allowed to, or not
 * possible because no status or position has the rule "Von Hand", because
 * it applies to nobody, or because everyone with it is on the Verteiler.
 */
export type AddingOffer =
  | "hidden"
  | "offered"
  | "no-rule"
  | "nobody-with-rule"
  | "nobody-left";

/** A member who can be added by hand. */
export type AddCandidate = {
  readonly id: string;
  readonly name: string;
  readonly status: MaybeText;
};

/** The chosen Verteiler with its settings, rules, and members. */
export type ManageListsRecord = {
  readonly name: string;
  readonly description: MaybeText;
  readonly profile: ProfileVisibility;
  readonly memberCount: number;
  readonly rules: readonly StatusRuleRow[];
  readonly positionRules: readonly PositionRuleEntry[];
  /** The positions that can have a rule. */
  readonly positions: readonly PositionOption[];
  readonly members: ManageListsMembers;
  readonly adding: AddingOffer;
};

/** The record panel: closed, loading, failed, gone, or the Verteiler. */
export type ManageListsDetail =
  | { readonly kind: "none" }
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "gone" }
  | { readonly kind: "loaded"; readonly record: ManageListsRecord };

/** The settings as the editor holds them, the texts as typed. */
export type ListSettingsForm = {
  readonly name: string;
  readonly description: string;
  readonly hidden: boolean;
};

/** What is wrong with the settings before or after they were sent. */
export type ListSettingsProblems = {
  readonly name: "none" | "missing" | "taken" | "long";
  readonly description: "none" | "long";
};

/**
 * The popup that is open: none, the editor of the settings, for a new
 * Verteiler too, the editor of the rules, the choice of members to add by
 * hand, or the question before deleting.
 */
export type ManageListsDialog =
  | { readonly kind: "none" }
  | {
      readonly kind: "settings";
      readonly mode: "create" | "change";
      readonly form: ListSettingsForm;
      readonly problems: ListSettingsProblems;
    }
  | {
      readonly kind: "rules";
      readonly name: string;
      readonly rules: readonly StatusRuleRow[];
      readonly positionRules: readonly PositionRuleRow[];
      readonly positions: readonly PositionOption[];
    }
  | {
      readonly kind: "add";
      readonly name: string;
      readonly query: string;
      /** Those the query finds. */
      readonly candidates: readonly AddCandidate[];
      /** The chosen members, also those the query does not find. */
      readonly chosen: readonly string[];
    }
  | {
      readonly kind: "delete";
      readonly name: string;
      readonly memberCount: number;
    };

/** A change that went wrong and stays until the next one. */
export type ManageListsNotice =
  | "none"
  | "gone"
  | "not-by-hand"
  | "unknown-member"
  | "failed";

/** The success toast of the last change: what it did, and a new key. */
export type ManageListsToast =
  | { readonly kind: "none" }
  | { readonly kind: "saved" | "deleted"; readonly key: number };

/** What the management of the Verteiler shows. */
export type ManageListsState = {
  /** Whether the user may change the Verteiler or only see them. */
  readonly access: "manage" | "view";
  readonly list: ManageListsList;
  readonly selectedId: string | undefined;
  readonly detail: ManageListsDetail;
  readonly dialog: ManageListsDialog;
  readonly notice: ManageListsNotice;
  readonly toast: ManageListsToast;
  readonly busy: ButtonState;
};

type Messages = (typeof distributionListsMessages)["de-DE"]["manage"];

type Props = {
  state: ManageListsState;
  onSelect: (id: string) => void;
  onDetailClose: () => void;
  onCreate: () => void;
  onEditSettings: () => void;
  onEditRules: () => void;
  onDelete: () => void;
  onAddMembers: () => void;
  onAddQueryChange: (query: string) => void;
  onAddChosenChange: (chosen: readonly string[]) => void;
  onRemoveMember: (memberId: string) => void;
  onSettingsChange: (change: Partial<ListSettingsForm>) => void;
  onRuleChange: (statusId: string, rule: RuleChoice) => void;
  onPositionRuleAdd: () => void;
  onPositionRuleChange: (
    key: string,
    change: Partial<Omit<PositionRuleRow, "key">>,
  ) => void;
  onPositionRuleRemove: (key: string) => void;
  onMoreMembers: () => void;
  onDialogSubmit: () => void;
  onDialogClose: () => void;
};

/** The rules in the order of PRD 014, the firmest first. */
const POSITION_RULES: readonly PositionRuleChoice[] = [
  "always",
  "opt_out",
  "opt_in",
  "by_hand",
];
const RULES: readonly RuleChoice[] = [...POSITION_RULES, "never"];

/**
 * The Verteiler (PRD 014): every one with its description, number of
 * members, and a mark while it is missing from the profiles. The chosen
 * one opens beside the list with its settings, its rules per status and
 * position, and who is on it and why. Whoever may only see them gets no actions;
 * adding members by hand and removing them is allowed separately.
 */
export function ManageListsView(props: Props): ReactElement {
  const messages = useMessages(distributionListsMessages).manage;
  return (
    <TemplateCollection
      header={{
        title: messages.title,
        description: messages.description,
        count: count(props.state.list, messages),
        primaryAction: createAction(props, messages),
      }}
      content={
        <>
          {pageNotice(props.state, messages)}
          {list(props, messages)}
        </>
      }
      overlays={
        <>
          {panel(props, messages)}
          {dialog(props, messages)}
          <AtomToast state={toastState(props.state.toast, messages)} />
        </>
      }
    />
  );
}

function count(state: ManageListsList, messages: Messages): string | undefined {
  switch (state.kind) {
    case "loading":
    case "failed":
    case "empty":
      return undefined;
    case "loaded":
      return messages.count(state.rows.length);
  }
}

function createAction(
  props: Props,
  messages: Messages,
): { label: string; onPress: () => void } | undefined {
  switch (props.state.access) {
    case "manage":
      return { label: messages.create, onPress: props.onCreate };
    case "view":
      return undefined;
  }
}

function list(props: Props, messages: Messages): ReactNode {
  const state = props.state.list;
  switch (state.kind) {
    case "loading":
      return (
        <OrgDataTable
          state="loading"
          label={messages.list}
          loadingLabel={messages.loading}
          empty={null}
          columns={columns(messages)}
          rows={[]}
        />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.loadFailed} />;
    case "empty":
      return (
        <OrgEmptyState
          glyph={glyphs.mail}
          title={messages.emptyTitle}
          message={messages.emptyMessage[props.state.access]}
          action={createAction(props, messages)}
        />
      );
    case "loaded":
      return (
        <OrgDataTable
          state="loaded"
          label={messages.list}
          loadingLabel={messages.loading}
          empty={null}
          columns={columns(messages)}
          rows={state.rows.map((row) => ({
            id: row.id,
            cells: [
              nameCell(row, messages),
              maybeText(row.description, messages),
              String(row.memberCount),
            ],
          }))}
          onRowAction={props.onSelect}
        />
      );
  }
}

function columns(messages: Messages): readonly TableColumn[] {
  return [
    { id: "name", label: messages.columns.name, isRowHeader: true },
    { id: "description", label: messages.columns.description },
    { id: "members", label: messages.columns.members },
  ];
}

function nameCell(row: ManageListsRow, messages: Messages): ReactNode {
  switch (row.profile) {
    case "shown":
      return <AtomText text={row.name} font="body" />;
    case "hidden":
      return (
        <>
          <AtomText text={row.name} font="body" />{" "}
          <AtomBadge label={messages.hidden} tone="neutral" />
        </>
      );
  }
}

function maybeText(text: MaybeText, messages: Messages): string {
  switch (text.kind) {
    case "empty":
      return messages.emptyValue;
    case "text":
      return text.text;
  }
}

function panel(props: Props, messages: Messages): ReactNode {
  const detail = props.state.detail;
  const common = {
    isOpen: true,
    recordKey: recordKey(props.state.selectedId),
    closeLabel: messages.close,
    onClose: props.onDetailClose,
  };
  switch (detail.kind) {
    case "none":
      return null;
    case "loading":
      return (
        <OrgRecordPanel {...common} title={messages.record}>
          <AtomText text={messages.recordLoading} font="body" color="muted" />
        </OrgRecordPanel>
      );
    case "failed":
      return (
        <OrgRecordPanel {...common} title={messages.record}>
          <MolNotice tone="danger" text={messages.recordFailed} />
        </OrgRecordPanel>
      );
    case "gone":
      return (
        <OrgRecordPanel {...common} title={messages.record}>
          <MolNotice tone="info" text={messages.unknownRecord} />
        </OrgRecordPanel>
      );
    case "loaded": {
      const record = detail.record;
      return (
        <OrgRecordPanel
          {...common}
          title={record.name}
          description={messages.members(record.memberCount)}
          menu={menu(record, props, messages)}
        >
          {panelNotice(props.state, messages)}
          <OrgDataSection
            title={messages.settings.title}
            action={editAction(props.state, props.onEditSettings, messages)}
            rows={[
              { label: messages.settings.name, value: record.name },
              {
                label: messages.settings.description,
                value: maybeText(record.description, messages),
              },
              {
                label: messages.settings.profile,
                value: messages.settings.profileValues[record.profile],
              },
            ]}
          />
          {rulesSection(record, props, messages)}
          {positionRulesSection(record, props, messages)}
          {membersSection(record, props, messages)}
        </OrgRecordPanel>
      );
    }
  }
}

function rulesSection(
  record: ManageListsRecord,
  props: Props,
  messages: Messages,
): ReactNode {
  switch (record.rules.length === 0) {
    case true:
      return (
        <OrgDataSection
          title={messages.rules.title}
          description={messages.rules.none}
          rows={[]}
        />
      );
    case false:
      return (
        <OrgDataSection
          title={messages.rules.title}
          action={editAction(props.state, props.onEditRules, messages)}
          rows={record.rules.map((row) => ({
            label: row.name,
            value: messages.rules.labels[row.rule],
          }))}
        />
      );
  }
}

/** Nothing while there is no position a rule could be set for. */
function positionRulesSection(
  record: ManageListsRecord,
  props: Props,
  messages: Messages,
): ReactNode {
  switch (record.positions.length === 0) {
    case true:
      return null;
    case false:
      return (
        <OrgDataSection
          title={messages.positionRules.title}
          description={positionRulesDescription(record, messages)}
          action={editAction(props.state, props.onEditRules, messages)}
          rows={record.positionRules.map((row) => ({
            label: row.name,
            value: messages.rules.labels[row.rule],
          }))}
        />
      );
  }
}

function positionRulesDescription(
  record: ManageListsRecord,
  messages: Messages,
): string {
  switch (record.positionRules.length === 0) {
    case true:
      return messages.positionRules.none;
    case false:
      return messages.positionRules.description;
  }
}

function membersSection(
  record: ManageListsRecord,
  props: Props,
  messages: Messages,
): ReactNode {
  const texts = messages.memberList;
  const members = record.members;
  const action = addAction(record.adding, props, messages);
  switch (members.kind) {
    case "empty":
      return (
        <OrgDataSection
          title={texts.title}
          description={emptyText(record.adding, messages)}
          action={action}
          rows={[]}
        />
      );
    case "some":
      return (
        <OrgDataSection
          title={texts.title}
          description={addingClosed(record.adding, messages)}
          action={action}
          rows={[]}
          content={
            <>
              <OrgItemList
                label={texts.title}
                emptyText={texts.none}
                items={members.rows.map((member) => ({
                  id: member.id,
                  label: member.name,
                  detail: memberDetail(member, messages),
                  actions: memberActions(member, props, messages),
                }))}
              />
              {moreMembers(members.more, props, messages)}
            </>
          }
        />
      );
  }
}

function addAction(
  adding: AddingOffer,
  props: Props,
  messages: Messages,
): { label: string; onPress: () => void } | undefined {
  switch (adding) {
    case "offered":
      return { label: messages.memberList.add, onPress: props.onAddMembers };
    case "hidden":
    case "no-rule":
    case "nobody-left":
      return undefined;
  }
}

/** Why nobody can be added, if so. */
function addingClosed(
  adding: AddingOffer,
  messages: Messages,
): string | undefined {
  switch (adding) {
    case "hidden":
    case "offered":
      return undefined;
    case "no-rule":
    case "nobody-with-rule":
    case "nobody-left":
      return messages.memberList.closed[adding];
  }
}

/** That nobody is on the Verteiler, and why nobody can be added, if so. */
function emptyText(adding: AddingOffer, messages: Messages): string {
  const texts = messages.memberList;
  switch (adding) {
    case "hidden":
    case "offered":
      return texts.none;
    case "no-rule":
    case "nobody-with-rule":
    case "nobody-left":
      return texts.noneAnd(texts.closed[adding]);
  }
}

/**
 * The status and why the member is on the Verteiler. A reason that names
 * the status stands alone.
 */
function memberDetail(member: ManageListsMember, messages: Messages): string {
  const reason = reasonText(member.reason, messages);
  switch (member.reason.kind) {
    case "status":
      return reason;
    case "position":
    case "own_choice":
    case "by_hand":
      switch (member.status.kind) {
        case "empty":
          return reason;
        case "text":
          return messages.memberList.detail(member.status.text, reason);
      }
  }
}

/** Removing, for a member who was added by hand. */
function memberActions(
  member: ManageListsMember,
  props: Props,
  messages: Messages,
): ItemListItem["actions"] {
  switch (member.removal) {
    case "none":
      return undefined;
    case "offered":
    case "busy":
      return {
        label: messages.actions(member.name),
        groups: [
          [
            {
              id: "remove",
              label: messages.memberList.remove,
              isDisabled: member.removal === "busy",
              onAction: () => props.onRemoveMember(member.id),
            },
          ],
        ],
      };
  }
}

function reasonText(reason: MemberReason, messages: Messages): string {
  const reasons = messages.memberList.reasons;
  switch (reason.kind) {
    case "status":
    case "position":
      return reasons[reason.kind](reason.name);
    case "own_choice":
    case "by_hand":
      return reasons[reason.kind];
  }
}

function moreMembers(
  more: "none" | "available",
  props: Props,
  messages: Messages,
): ReactNode {
  switch (more) {
    case "none":
      return null;
    case "available":
      return (
        <AtomButton
          label={messages.memberList.more}
          appearance="secondary"
          onPress={props.onMoreMembers}
        />
      );
  }
}

function editAction(
  state: ManageListsState,
  onPress: () => void,
  messages: Messages,
): { label: string; onPress: () => void } | undefined {
  switch (state.access) {
    case "manage":
      return { label: messages.edit, onPress };
    case "view":
      return undefined;
  }
}

function menu(
  record: ManageListsRecord,
  props: Props,
  messages: Messages,
): RecordPanelMenu | undefined {
  switch (props.state.access) {
    case "manage":
      return {
        label: messages.actions(record.name),
        actions: [
          { label: messages.delete, onPress: props.onDelete, isDanger: true },
        ],
      };
    case "view":
      return undefined;
  }
}

function dialog(props: Props, messages: Messages): ReactNode {
  const state = props.state;
  const editor = {
    isOpen: true,
    notice: changeNotice(state.notice, messages),
    submitLabel: messages.save,
    cancelLabel: messages.cancel,
    submitState: state.busy,
    onSubmit: props.onDialogSubmit,
    onClose: props.onDialogClose,
  };
  switch (state.dialog.kind) {
    case "none":
      return null;
    case "settings":
      return (
        <OrgEditDialog
          {...editor}
          key={state.dialog.kind}
          title={settingsTitle(state.dialog.mode, messages)}
          fields={settingsFields(
            state.dialog.form,
            state.dialog.problems,
            props,
            messages,
          )}
        />
      );
    case "rules":
      return (
        <OrgEditDialog
          {...editor}
          key={state.dialog.kind}
          title={messages.editors.rules(state.dialog.name)}
          description={messages.editors.rulesHint}
          fields={
            <>
              {ruleFields(state.dialog.rules, props, messages)}
              {positionRuleFields(state.dialog, props, messages)}
            </>
          }
        />
      );
    case "add":
      return (
        <OrgEditDialog
          {...editor}
          key={state.dialog.kind}
          title={messages.adding.title}
          description={state.dialog.name}
          submitLabel={messages.adding.submit(state.dialog.chosen.length)}
          submitState={addSubmitState(state.busy, state.dialog.chosen)}
          fields={
            <>
              <MolSearchField
                label={messages.adding.search}
                value={state.dialog.query}
                onChange={props.onAddQueryChange}
              />
              {candidateChoices(state.dialog, props, messages)}
            </>
          }
        />
      );
    case "delete":
      return (
        <OrgConfirmDialog
          isOpen={true}
          title={messages.deleteTitle}
          description={messages.deleteConsequence(
            state.dialog.name,
            state.dialog.memberCount,
          )}
          confirmLabel={messages.delete}
          cancelLabel={messages.cancel}
          confirmState={state.busy}
          onConfirm={props.onDialogSubmit}
          onClose={props.onDialogClose}
        />
      );
  }
}

function addSubmitState(
  busy: ButtonState,
  chosen: readonly string[],
): ButtonState {
  switch (chosen.length === 0) {
    case true:
      return "disabled";
    case false:
      return busy;
  }
}

function candidateChoices(
  dialog: Extract<ManageListsDialog, { kind: "add" }>,
  props: Props,
  messages: Messages,
): ReactNode {
  switch (dialog.candidates.length === 0) {
    case true:
      return (
        <AtomText
          text={messages.adding.nobodyFound}
          font="body"
          color="muted"
          element="p"
        />
      );
    case false:
      return (
        <MolCheckboxGroup
          label={messages.adding.members}
          options={dialog.candidates.map((member) => ({
            value: member.id,
            label: member.name,
            detail: maybeText(member.status, messages),
          }))}
          value={dialog.chosen}
          onChange={props.onAddChosenChange}
        />
      );
  }
}

function settingsTitle(mode: "create" | "change", messages: Messages): string {
  switch (mode) {
    case "create":
      return messages.editors.create;
    case "change":
      return messages.editors.settings;
  }
}

function settingsFields(
  form: ListSettingsForm,
  problems: ListSettingsProblems,
  props: Props,
  messages: Messages,
): ReactNode {
  const fields = messages.fields;
  return (
    <>
      <MolTextField
        label={fields.name}
        value={form.name}
        autoComplete="off"
        isRequired={true}
        error={nameError(problems.name, messages)}
        onChange={(name) => props.onSettingsChange({ name })}
      />
      <MolTextField
        label={fields.description}
        value={form.description}
        autoComplete="off"
        hint={fields.descriptionHint}
        error={descriptionError(problems.description, messages)}
        onChange={(description) => props.onSettingsChange({ description })}
      />
      <MolCheckboxField
        label={fields.hidden}
        hint={fields.hiddenHint}
        isSelected={form.hidden}
        onChange={(hidden) => props.onSettingsChange({ hidden })}
      />
    </>
  );
}

function ruleFields(
  rules: readonly StatusRuleRow[],
  props: Props,
  messages: Messages,
): ReactNode {
  return rules.map((row) => (
    <AtomSelect
      key={row.statusId}
      label={row.name}
      value={row.rule}
      options={ruleOptions(RULES, messages)}
      onChange={(value) =>
        props.onRuleChange(row.statusId, value as RuleChoice)
      }
    />
  ));
}

/** The rules for positions, once there is a position to choose. */
function positionRuleFields(
  dialog: Extract<ManageListsDialog, { kind: "rules" }>,
  props: Props,
  messages: Messages,
): ReactNode {
  switch (dialog.positions.length === 0) {
    case true:
      return null;
    case false:
      return (
        <OrgRemovableRows
          title={messages.positionRules.title}
          rows={dialog.positionRules.map((row) =>
            positionRuleRow(row, dialog, props, messages),
          )}
          add={{
            label: messages.positionRules.add,
            state: addState(
              dialog.positionRules.length < dialog.positions.length,
            ),
            onPress: props.onPositionRuleAdd,
          }}
        />
      );
  }
}

/** A position, one that no other row has, and its rule. */
function positionRuleRow(
  row: PositionRuleRow,
  dialog: Extract<ManageListsDialog, { kind: "rules" }>,
  props: Props,
  messages: Messages,
): RemovableRowItem {
  const taken = dialog.positionRules
    .filter((other) => other.key !== row.key)
    .map((other) => other.positionId);
  const name = dialog.positions
    .filter((position) => position.id === row.positionId)
    .map((position) => position.name)
    .join("");
  return {
    id: row.key,
    short: (
      <AtomSelect
        label={messages.positionRules.position}
        value={row.positionId}
        options={dialog.positions
          .filter((position) => !taken.includes(position.id))
          .map((position) => ({ value: position.id, label: position.name }))}
        onChange={(positionId) =>
          props.onPositionRuleChange(row.key, { positionId })
        }
      />
    ),
    long: (
      <AtomSelect
        label={messages.positionRules.rule}
        value={row.rule}
        options={ruleOptions(POSITION_RULES, messages)}
        onChange={(value) =>
          props.onPositionRuleChange(row.key, {
            rule: value as PositionRuleChoice,
          })
        }
      />
    ),
    remove: {
      label: messages.positionRules.remove(name),
      onPress: () => props.onPositionRuleRemove(row.key),
    },
  };
}

function addState(hasFreePosition: boolean): ButtonState {
  switch (hasFreePosition) {
    case true:
      return "enabled";
    case false:
      return "disabled";
  }
}

function ruleOptions(
  rules: readonly RuleChoice[],
  messages: Messages,
): readonly SelectOption[] {
  return rules.map((rule) => ({
    value: rule,
    label: messages.rules.labels[rule],
  }));
}

function nameError(
  problem: ListSettingsProblems["name"],
  messages: Messages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "missing":
      return messages.problems.missing;
    case "taken":
      return messages.problems.nameTaken;
    case "long":
      return messages.problems.nameLong;
  }
}

function descriptionError(
  problem: ListSettingsProblems["description"],
  messages: Messages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "long":
      return messages.problems.descriptionLong;
  }
}

/**
 * Failures of the editors appear in them; those of deleting, whose question
 * closes, and of removing a member in the record panel, or above the list while none is chosen.
 */
function pageNotice(state: ManageListsState, messages: Messages): ReactNode {
  switch (state.detail.kind) {
    case "none":
      return panelNotice(state, messages);
    case "loading":
    case "failed":
    case "gone":
    case "loaded":
      return null;
  }
}

function panelNotice(state: ManageListsState, messages: Messages): ReactNode {
  switch (state.dialog.kind) {
    case "settings":
    case "rules":
    case "add":
      return null;
    case "none":
    case "delete":
      return changeNotice(state.notice, messages);
  }
}

function changeNotice(
  notice: ManageListsNotice,
  messages: Messages,
): ReactNode {
  switch (notice) {
    case "none":
      return null;
    case "gone":
    case "not-by-hand":
    case "unknown-member":
    case "failed":
      return <MolNotice tone="danger" text={messages.notices[notice]} />;
  }
}

function toastState(toast: ManageListsToast, messages: Messages): ToastState {
  switch (toast.kind) {
    case "none":
      return { status: "none" };
    case "saved":
      return {
        status: "shown",
        key: String(toast.key),
        message: messages.saved,
      };
    case "deleted":
      return {
        status: "shown",
        key: String(toast.key),
        message: messages.deleted,
      };
  }
}

/** A closed record panel names no record. */
const NO_RECORD = "";

function recordKey(selectedId: string | undefined): string {
  switch (typeof selectedId) {
    case "string":
      return selectedId;
    case "undefined":
      return NO_RECORD;
  }
}
