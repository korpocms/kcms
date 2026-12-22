import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import { AtomSelect } from "../../../../design-system/atoms/select/atom-select.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import {
  type ItemListFilter,
  OrgItemList,
} from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import {
  OrgPageHeader,
  type PageHeaderAction,
} from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateMasterDetail } from "../../../../design-system/templates/master-detail/template-master-detail.tsx";
import { membersMessages } from "../messages/members-messages";
import {
  type BusyState,
  type ChangeNotice,
  type ChangeToast,
  type FieldProblem,
  toastState,
} from "./members-view";

/**
 * The status list: loading, failed, empty, or the statuses.
 */
export type StatusListState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "empty" }
  | {
      readonly kind: "loaded";
      readonly statuses: readonly {
        readonly id: string;
        readonly displayName: string;
        readonly isMember: boolean;
      }[];
    };

/**
 * A new or existing status as typed. isMember is "yes" or "no".
 */
export type StatusForm = {
  readonly displayName: string;
  readonly isMember: "yes" | "no";
  readonly nameProblem: FieldProblem;
};

/**
 * The details: nothing chosen, or the chosen status.
 */
export type StatusDetailState =
  | { readonly kind: "none" }
  | {
      readonly kind: "existing";
      readonly displayName: string;
      readonly isMember: boolean;
    };

/**
 * The popup that is open: none, a new status, a copy of the chosen one,
 * the chosen one, or the question before deleting it.
 */
export type StatusDialogState =
  | { readonly kind: "none" }
  | { readonly kind: "create"; readonly form: StatusForm }
  | { readonly kind: "duplicate"; readonly form: StatusForm }
  | { readonly kind: "edit"; readonly form: StatusForm }
  | { readonly kind: "delete"; readonly name: string };

/**
 * Which statuses the list shows: all, only those that count as
 * membership, or only those that do not. The first value is the default.
 */
export type StatusFilter = {
  readonly membership: "all" | "member" | "not-member";
};

/**
 * What the status administration shows. The order can only change while
 * the filter shows every status.
 */
export type StatusesState = {
  readonly list: StatusListState;
  readonly filter: StatusFilter;
  readonly selectedId: string | undefined;
  readonly detail: StatusDetailState;
  readonly dialog: StatusDialogState;
  readonly notice: ChangeNotice;
  readonly toast: ChangeToast;
  readonly busy: BusyState;
};

type Messages = (typeof membersMessages)["de-DE"];

type Props = {
  state: StatusesState;
  navigation: ReactNode;
  onSelect: (id: string) => void;
  onCreate: () => void;
  /** Opens the duplicate with the name the copy gets at first. */
  onDuplicate: (displayName: string) => void;
  onEdit: () => void;
  onDelete: () => void;
  onDisplayNameChange: (value: string) => void;
  onIsMemberChange: (value: string) => void;
  onFilterChange: (filter: StatusFilter) => void;
  /** Left out while the filter hides statuses from the order. */
  onMove?: (id: string, toIndex: number) => void;
  permissionsSection: (description: string) => ReactNode;
  onDialogSubmit: () => void;
  onDialogClose: () => void;
};

const YES: StatusForm["isMember"] = "yes";
const NO: StatusForm["isMember"] = "no";

/**
 * The membership statuses next to the chosen one, edited in a popup.
 */
export function StatusesView(props: Props): ReactElement {
  const messages = useMessages(membersMessages);
  return (
    <TemplateMasterDetail
      navigation={
        <>
          {props.navigation}
          <OrgPageHeader
            title={messages.statuses.title}
            description={messages.statuses.description}
            primaryAction={{
              label: messages.statuses.create,
              onPress: props.onCreate,
            }}
            secondaryActions={duplicateAction(props, messages)}
          />
        </>
      }
      master={statusList(props, messages)}
      detail={
        <>
          {pageNotice(props.state, messages)}
          {detail(props, messages)}
          {dialog(props, messages)}
          <AtomToast state={toastState(props.state.toast, messages)} />
        </>
      }
    />
  );
}

function statusList(props: Props, messages: Messages): ReactNode {
  const state = props.state;
  switch (state.list.kind) {
    case "loading":
      return (
        <OrgItemList
          label={messages.statuses.list}
          emptyText={messages.statuses.empty}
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
          title={messages.statuses.empty}
          message={messages.statuses.emptyMessage}
          action={{ label: messages.statuses.create, onPress: props.onCreate }}
        />
      );
    case "loaded":
      return (
        <OrgItemList
          label={messages.statuses.list}
          emptyText={messages.statuses.empty}
          items={state.list.statuses.map((status) => ({
            id: status.id,
            label: status.displayName,
            detail: membership(status.isMember, messages),
          }))}
          selectedId={state.selectedId}
          onSelect={props.onSelect}
          onMove={props.onMove}
          filter={statusFilter(props, messages)}
        />
      );
  }
}

function statusFilter(props: Props, messages: Messages): ItemListFilter {
  const memberships = ["all", "member", "not-member"] as const;
  return {
    label: messages.common.filter,
    sections: [
      {
        id: "membership",
        title: messages.statuses.kind,
        selectedId: props.state.filter.membership,
        options: memberships.map((membership) => ({
          id: membership,
          label: membershipFilterLabel(membership, messages),
          onSelect: () => props.onFilterChange({ membership }),
        })),
      },
    ],
    reset: {
      label: messages.common.resetFilter,
      onReset: () => props.onFilterChange({ membership: "all" }),
    },
  };
}

function membershipFilterLabel(
  membership: StatusFilter["membership"],
  messages: Messages,
): string {
  switch (membership) {
    case "all":
      return messages.statuses.allStatuses;
    case "member":
      return messages.statuses.countsAsMember;
    case "not-member":
      return messages.statuses.countsNotAsMember;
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
    case "existing":
      return (
        <>
          <OrgDataSection
            title={state.detail.displayName}
            rows={[
              {
                label: messages.statuses.displayName,
                value: state.detail.displayName,
              },
              {
                label: messages.statuses.isMember,
                value: yesNo(state.detail.isMember, messages),
              },
            ]}
            action={{ label: messages.common.edit, onPress: props.onEdit }}
          />
          {props.permissionsSection(messages.statuses.permissionsDescription)}
          <AtomButton
            label={messages.statuses.delete}
            appearance="danger"
            onPress={props.onDelete}
          />
        </>
      );
  }
}

function dialog(props: Props, messages: Messages): ReactNode {
  const state = props.state;
  switch (state.dialog.kind) {
    case "none":
      return null;
    case "create":
      return editDialog(
        messages.statuses.newTitle,
        state.dialog.form,
        undefined,
        props,
        messages,
      );
    case "duplicate":
      return (
        <OrgEditDialog
          isOpen={true}
          title={messages.statuses.duplicateTitle}
          notice={notice(props.state.notice, messages)}
          fields={nameField(state.dialog.form, props, messages)}
          submitLabel={messages.common.save}
          cancelLabel={messages.common.cancel}
          submitState={props.state.busy}
          onSubmit={props.onDialogSubmit}
          onClose={props.onDialogClose}
        />
      );
    case "edit":
      return editDialog(
        messages.statuses.editTitle,
        state.dialog.form,
        { label: messages.common.delete, onPress: props.onDelete },
        props,
        messages,
      );
    case "delete":
      return (
        <OrgConfirmDialog
          isOpen={true}
          title={messages.statuses.deleteTitle}
          description={messages.statuses.deleteConsequence(state.dialog.name)}
          confirmLabel={messages.common.delete}
          cancelLabel={messages.common.cancel}
          confirmState={state.busy}
          onConfirm={props.onDialogSubmit}
          onClose={props.onDialogClose}
        />
      );
  }
}

function editDialog(
  title: string,
  form: StatusForm,
  deleteAction: { label: string; onPress: () => void } | undefined,
  props: Props,
  messages: Messages,
): ReactNode {
  return (
    <OrgEditDialog
      isOpen={true}
      title={title}
      notice={notice(props.state.notice, messages)}
      fields={
        <>
          {nameField(form, props, messages)}
          <AtomSelect
            label={messages.statuses.isMember}
            value={form.isMember}
            options={[
              { value: YES, label: messages.statuses.yes },
              { value: NO, label: messages.statuses.no },
            ]}
            onChange={props.onIsMemberChange}
          />
        </>
      }
      submitLabel={messages.common.save}
      cancelLabel={messages.common.cancel}
      submitState={props.state.busy}
      deleteAction={deleteAction}
      onSubmit={props.onDialogSubmit}
      onClose={props.onDialogClose}
    />
  );
}

function nameField(
  form: StatusForm,
  props: Props,
  messages: Messages,
): ReactNode {
  return (
    <MolTextField
      label={messages.statuses.displayName}
      value={form.displayName}
      onChange={props.onDisplayNameChange}
      autoComplete="off"
      isRequired={true}
      error={fieldError(form.nameProblem, messages.statuses.nameMissing)}
    />
  );
}

function membership(isMember: boolean, messages: Messages): string {
  switch (isMember) {
    case true:
      return messages.statuses.countsAsMember;
    case false:
      return messages.statuses.countsNotAsMember;
  }
}

function yesNo(value: boolean, messages: Messages): string {
  switch (value) {
    case true:
      return messages.statuses.yes;
    case false:
      return messages.statuses.no;
  }
}

/**
 * Refusals and failures of an edit popup appear in it; the others on the
 * page.
 */
function pageNotice(state: StatusesState, messages: Messages): ReactNode {
  switch (state.dialog.kind) {
    case "none":
    case "delete":
      return notice(state.notice, messages);
    case "create":
    case "duplicate":
    case "edit":
      return null;
  }
}

function notice(notice: ChangeNotice, messages: Messages): ReactNode {
  switch (notice) {
    case "none":
      return null;
    case "refused":
      return <MolNotice tone="danger" text={messages.common.refused} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.common.failed} />;
  }
}

function fieldError(
  problem: FieldProblem,
  message: string,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "missing":
    case "too-long":
    case "invalid":
      return message;
  }
}

function duplicateAction(
  props: Props,
  messages: Messages,
): readonly PageHeaderAction[] {
  switch (props.state.detail.kind) {
    case "none":
      return [];
    case "existing": {
      const name = messages.statuses.copyName(props.state.detail.displayName);
      return [
        {
          label: messages.statuses.duplicate,
          onPress: () => props.onDuplicate(name),
        },
      ];
    }
  }
}
