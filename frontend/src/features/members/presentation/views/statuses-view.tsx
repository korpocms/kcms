import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import { AtomModal } from "../../../../design-system/atoms/modal/atom-modal.tsx";
import type { TableColumn } from "../../../../design-system/atoms/table/atom-table.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgDataTable } from "../../../../design-system/organisms/data-table/org-data-table.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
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
      }[];
    };

/**
 * A new or existing status as typed.
 */
export type StatusForm = {
  readonly displayName: string;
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
 * What the status administration shows.
 */
export type StatusesState = {
  readonly list: StatusListState;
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
  onSelect: (id: string) => void;
  onDetailClose: () => void;
  onCreate: () => void;
  /** Opens the duplicate with the name the copy gets at first. */
  onDuplicate: (displayName: string) => void;
  onEdit: () => void;
  onDelete: () => void;
  onDisplayNameChange: (value: string) => void;
  onMove: (id: string, toIndex: number) => void;
  permissionsSection: (description: string) => ReactNode;
  onDialogSubmit: () => void;
  onDialogClose: () => void;
};

/**
 * The membership statuses in a table; the chosen one opens in a side
 * panel, and popups edit it.
 */
export function StatusesView(props: Props): ReactElement {
  const messages = useMessages(membersMessages);
  return (
    <TemplateCollection
      header={
        <OrgPageHeader
          title={messages.statuses.title}
          description={messages.statuses.description}
          primaryAction={{
            label: messages.statuses.create,
            onPress: props.onCreate,
          }}
        />
      }
      content={
        <>
          {listNotice(props, messages)}
          {statusTable(props, messages)}
        </>
      }
      overlays={
        <>
          {detailPanel(props, messages)}
          {dialog(props, messages)}
          <AtomToast state={toastState(props.state.toast, messages)} />
        </>
      }
    />
  );
}

function statusTable(props: Props, messages: Messages): ReactNode {
  const list = props.state.list;
  switch (list.kind) {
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
    case "loading":
      return (
        <OrgDataTable
          state="loading"
          label={messages.statuses.list}
          loadingLabel={messages.common.loading}
          empty={null}
          columns={statusColumns(messages)}
          rows={[]}
        />
      );
    case "loaded":
      return (
        <OrgDataTable
          state="loaded"
          label={messages.statuses.list}
          loadingLabel={messages.common.loading}
          empty={null}
          columns={statusColumns(messages)}
          rows={list.statuses.map((status) => ({
            id: status.id,
            cells: [status.displayName],
          }))}
          onRowAction={props.onSelect}
          onMove={props.onMove}
          moveLabel={messages.statuses.order}
        />
      );
  }
}

function statusColumns(messages: Messages): readonly TableColumn[] {
  return [{ id: "name", label: messages.statuses.displayName }];
}

/** Without an open side panel, notices show above the table. */
function listNotice(props: Props, messages: Messages): ReactNode {
  switch (props.state.detail.kind) {
    case "none":
      return pageNotice(props.state, messages);
    case "existing":
      return null;
  }
}

function detailPanel(props: Props, messages: Messages): ReactNode {
  const detail = props.state.detail;
  switch (detail.kind) {
    case "none":
      return null;
    case "existing": {
      const copyName = messages.statuses.copyName(detail.displayName);
      return (
        <AtomModal
          isOpen={true}
          title={detail.displayName}
          presentation="side-panel"
          onClose={props.onDetailClose}
          footer={
            <>
              <AtomButton
                label={messages.statuses.duplicate}
                appearance="secondary"
                onPress={() => props.onDuplicate(copyName)}
              />
              <AtomButton
                label={messages.common.close}
                appearance="secondary"
                onPress={props.onDetailClose}
              />
            </>
          }
        >
          {pageNotice(props.state, messages)}
          {detailContent(detail.displayName, props, messages)}
        </AtomModal>
      );
    }
  }
}

function detailContent(
  displayName: string,
  props: Props,
  messages: Messages,
): ReactNode {
  return (
    <>
      <OrgDataSection
        title={messages.statuses.details}
        rows={[
          {
            label: messages.statuses.displayName,
            value: displayName,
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
      fields={nameField(form, props, messages)}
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
    case "account-needs-member":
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
