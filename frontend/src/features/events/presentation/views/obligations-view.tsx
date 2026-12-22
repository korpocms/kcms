import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { MolTitleMessage } from "../../../../design-system/molecules/title-message/mol-title-message.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import { OrgDangerZone } from "../../../../design-system/organisms/danger-zone/org-danger-zone.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgItemList } from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateMasterDetail } from "../../../../design-system/templates/master-detail/template-master-detail.tsx";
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
  onMove: (id: string, toIndex: number) => void;
  onCreate: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onFormChange: (form: ObligationForm) => void;
  onDialogSubmit: () => void;
  onDialogClose: () => void;
};

/**
 * The Verbindlichkeiten in their order next to the chosen one, and the
 * dialogs that change them (PRD 007).
 */
export function ObligationsView(props: Props): ReactElement {
  const messages = useMessages(eventsMessages);
  return (
    <TemplateMasterDetail
      navigation={
        <OrgPageHeader
          title={messages.obligations.title}
          description={messages.obligations.description}
          primaryAction={{
            label: messages.obligations.create,
            onPress: props.onCreate,
          }}
        />
      }
      master={obligationList(props, messages)}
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

function obligationList(props: Props, messages: Messages): ReactNode {
  const list = props.state.list;
  switch (list.kind) {
    case "loading":
      return (
        <OrgItemList
          label={messages.obligations.list}
          emptyText={messages.obligations.empty}
          items={[]}
          loadingLabel={messages.common.loading}
        />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "loaded":
      return (
        <OrgItemList
          label={messages.obligations.list}
          emptyText={messages.obligations.empty}
          items={list.obligations.map((obligation) => ({
            id: obligation.id,
            label: obligation.displayName,
            badges: [{ label: obligation.abbreviation, tone: "neutral" }],
          }))}
          selectedId={props.state.selectedId}
          onSelect={props.onSelect}
          onMove={props.onMove}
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
    case "existing": {
      const obligation = state.detail.obligation;
      return (
        <>
          <MolTitleMessage
            title={obligation.displayName}
            message={obligation.abbreviation}
          />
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
        </>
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
