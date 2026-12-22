import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomModal } from "../../../../design-system/atoms/modal/atom-modal.tsx";
import type { TableColumn } from "../../../../design-system/atoms/table/atom-table.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import { OrgDangerZone } from "../../../../design-system/organisms/danger-zone/org-danger-zone.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgDataTable } from "../../../../design-system/organisms/data-table/org-data-table.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { eventsMessages } from "../messages/events-messages";
import {
  type ChangeNotice,
  fieldError,
  type FieldProblem,
} from "./events-view";

/**
 * A Verbindlichkeit of the list, in its order.
 */
export type ObligationItem = {
  readonly id: string;
  readonly displayName: string;
  readonly abbreviation: string;
};

/**
 * A new or existing Verbindlichkeit as typed.
 */
export type ObligationForm = {
  readonly displayName: string;
  readonly abbreviation: string;
  readonly nameProblem: FieldProblem;
  readonly abbreviationProblem: FieldProblem;
};

/**
 * What the administration of Verbindlichkeiten shows.
 */
export type ObligationsState = {
  readonly list:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | {
        readonly kind: "loaded";
        readonly obligations: readonly ObligationItem[];
      };
  readonly selectedId: string | undefined;
  readonly detail:
    | { readonly kind: "none" }
    | { readonly kind: "existing"; readonly obligation: ObligationItem };
  readonly dialog:
    | { readonly kind: "none" }
    | { readonly kind: "create" | "edit"; readonly form: ObligationForm }
    | { readonly kind: "delete"; readonly name: string };
  readonly notice: ChangeNotice;
  readonly toast:
    | { readonly kind: "none" }
    | {
        readonly kind: "shown";
        readonly key: number;
        readonly change: "saved" | "deleted";
      };
  readonly busy: ButtonState;
};

type Messages = (typeof eventsMessages)["de-DE"];

type Props = {
  state: ObligationsState;
  onSelect: (id: string) => void;
  onDetailClose: () => void;
  onMove: (id: string, toIndex: number) => void;
  onCreate: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onFormChange: (form: ObligationForm) => void;
  onDialogSubmit: () => void;
  onDialogClose: () => void;
};

/**
 * The Verbindlichkeiten in their order in a table; the chosen one opens
 * in a side panel, and dialogs change it (PRD 007).
 */
export function ObligationsView(props: Props): ReactElement {
  const messages = useMessages(eventsMessages);
  return (
    <TemplateCollection
      header={
        <OrgPageHeader
          title={messages.obligations.title}
          description={messages.obligations.description}
          primaryAction={{
            label: messages.obligations.create,
            onPress: props.onCreate,
          }}
        />
      }
      content={
        <>
          {listNotice(props, messages)}
          {obligationTable(props, messages)}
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

function obligationTable(props: Props, messages: Messages): ReactNode {
  const list = props.state.list;
  switch (list.kind) {
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "loading":
      return (
        <OrgDataTable
          state="loading"
          label={messages.obligations.list}
          loadingLabel={messages.common.loading}
          empty={null}
          columns={obligationColumns(messages)}
          rows={[]}
        />
      );
    case "loaded":
      return (
        <OrgDataTable
          state="loaded"
          label={messages.obligations.list}
          loadingLabel={messages.common.loading}
          empty={messages.obligations.empty}
          columns={obligationColumns(messages)}
          rows={list.obligations.map((obligation) => ({
            id: obligation.id,
            cells: [obligation.displayName, obligation.abbreviation],
          }))}
          onRowAction={props.onSelect}
          onMove={props.onMove}
          moveLabel={messages.obligations.order}
        />
      );
  }
}

function obligationColumns(messages: Messages): readonly TableColumn[] {
  return [
    { id: "name", label: messages.obligations.displayName },
    { id: "abbreviation", label: messages.obligations.abbreviation },
  ];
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
  const state = props.state;
  switch (state.detail.kind) {
    case "none":
      return null;
    case "existing": {
      const obligation = state.detail.obligation;
      return (
        <AtomModal
          isOpen={true}
          title={obligation.displayName}
          presentation="side-panel"
          onClose={props.onDetailClose}
          footer={
            <AtomButton
              label={messages.events.closeDetail}
              appearance="secondary"
              onPress={props.onDetailClose}
            />
          }
        >
          {pageNotice(state, messages)}
          <OrgDataSection
            title={messages.obligations.details}
            rows={[
              {
                label: messages.obligations.displayName,
                value: obligation.displayName,
              },
              {
                label: messages.obligations.abbreviation,
                value: obligation.abbreviation,
              },
            ]}
            action={{ label: messages.common.edit, onPress: props.onEdit }}
          />
          <OrgDangerZone
            title={messages.common.dangerZone}
            rows={[
              {
                title: messages.obligations.delete,
                description: messages.obligations.deleteHint,
                action: {
                  label: messages.common.delete,
                  onPress: props.onDelete,
                  state: dangerState(state.busy),
                },
              },
            ]}
          />
        </AtomModal>
      );
    }
  }
}

function dangerState(busy: ButtonState): ButtonState {
  switch (busy) {
    case "enabled":
      return "enabled";
    case "disabled":
    case "pending":
      return "disabled";
  }
}

function dialog(props: Props, messages: Messages): ReactNode {
  const state = props.state;
  const edit = {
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
          {...edit}
          title={messages.obligations.newTitle}
          fields={formFields(state.dialog.form, props, messages)}
        />
      );
    case "edit":
      return (
        <OrgEditDialog
          {...edit}
          title={messages.obligations.editTitle}
          fields={formFields(state.dialog.form, props, messages)}
        />
      );
    case "delete":
      return (
        <OrgConfirmDialog
          isOpen={true}
          title={messages.obligations.deleteTitle}
          description={messages.obligations.deleteDescription(
            state.dialog.name,
          )}
          confirmLabel={messages.common.delete}
          cancelLabel={messages.common.cancel}
          confirmState={state.busy}
          onConfirm={props.onDialogSubmit}
          onClose={props.onDialogClose}
        />
      );
  }
}

function formFields(
  form: ObligationForm,
  props: Props,
  messages: Messages,
): ReactNode {
  return (
    <>
      <MolTextField
        label={messages.obligations.displayName}
        value={form.displayName}
        onChange={(displayName) =>
          props.onFormChange({ ...form, displayName, nameProblem: "none" })
        }
        autoComplete="off"
        isRequired={true}
        error={fieldError(form.nameProblem, messages.obligations.nameMissing)}
      />
      <MolTextField
        label={messages.obligations.abbreviation}
        value={form.abbreviation}
        onChange={(abbreviation) =>
          props.onFormChange({
            ...form,
            abbreviation,
            abbreviationProblem: "none",
          })
        }
        hint={messages.obligations.abbreviationHint}
        autoComplete="off"
        isRequired={true}
        error={fieldError(
          form.abbreviationProblem,
          messages.obligations.abbreviationMissing,
        )}
      />
    </>
  );
}

function pageNotice(state: ObligationsState, messages: Messages): ReactNode {
  switch (state.dialog.kind) {
    case "none":
    case "delete":
      return changeNotice(state.notice, messages);
    case "create":
    case "edit":
      return null;
  }
}

function changeNotice(notice: ChangeNotice, messages: Messages): ReactNode {
  switch (notice) {
    case "none":
      return null;
    case "in-use":
      return <MolNotice tone="danger" text={messages.common.inUse} />;
    case "title-missing":
    case "ends-before-start":
    case "invalid-recurrence":
    case "outside-series":
    case "refused":
      return <MolNotice tone="danger" text={messages.common.refused} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.common.failed} />;
  }
}

function toastState(
  toast: ObligationsState["toast"],
  messages: Messages,
): ToastState {
  switch (toast.kind) {
    case "none":
      return { status: "none" };
    case "shown":
      return {
        status: "shown",
        key: String(toast.key),
        message: messages.common[toast.change],
      };
  }
}
