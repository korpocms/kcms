import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import { OrgDangerZone } from "../../../../design-system/organisms/danger-zone/org-danger-zone.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import {
  type ItemListItem,
  OrgItemList,
} from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateMasterDetail } from "../../../../design-system/templates/master-detail/template-master-detail.tsx";
import { semestersMessages } from "../messages/semesters-messages";
import {
  type BusyState,
  type ChangeNotice,
  changeNotice,
  type DoneToast,
  dangerState,
  type FieldProblem,
  fieldError,
  toastState,
} from "./semesters-view";

/**
 * The position list: loading, failed, empty, or the positions.
 */
export type PositionListState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "empty" }
  | {
      readonly kind: "loaded";
      readonly positions: readonly {
        readonly id: string;
        readonly displayName: string;
      }[];
    };

/**
 * A new or existing position as typed.
 */
export type PositionForm = {
  readonly displayName: string;
  readonly nameProblem: FieldProblem;
};

/**
 * The details: nothing chosen, or the chosen position.
 */
export type PositionDetailState =
  | { readonly kind: "none" }
  | { readonly kind: "existing"; readonly displayName: string };

/**
 * The open dialog: none, creating or renaming a position, or confirming
 * that it is deleted.
 */
export type PositionDialogState =
  | { readonly kind: "none" }
  | { readonly kind: "create"; readonly form: PositionForm }
  | { readonly kind: "rename"; readonly form: PositionForm }
  | { readonly kind: "delete"; readonly name: string };

/**
 * What the position administration shows.
 */
export type PositionsState = {
  readonly list: PositionListState;
  readonly selectedId: string | undefined;
  readonly detail: PositionDetailState;
  readonly dialog: PositionDialogState;
  readonly notice: ChangeNotice;
  readonly toast: DoneToast;
  readonly busy: BusyState;
};

/**
 * Whether each position offers the permissions it grants, and what opens
 * them. Only the app knows whether the user may change them.
 */
export type PermissionsOffer =
  | { readonly kind: "hidden" }
  | { readonly kind: "offered"; readonly onOpen: (id: string) => void };

type Messages = (typeof semestersMessages)["de-DE"];

type Props = {
  state: PositionsState;
  navigation: ReactNode;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onRename: () => void;
  onDelete: () => void;
  onMove: (id: string, toIndex: number) => void;
  permissions: PermissionsOffer;
  onDisplayNameChange: (value: string) => void;
  onDialogSubmit: () => void;
  onDialogClose: () => void;
};

/**
 * The positions in their order next to the chosen one, and the dialogs
 * that change them.
 */
export function PositionsView(props: Props): ReactElement {
  const messages = useMessages(semestersMessages);
  return (
    <TemplateMasterDetail
      navigation={
        <>
          {props.navigation}
          <OrgPageHeader
            title={messages.positions.title}
            description={messages.positions.description}
            primaryAction={{
              label: messages.positions.create,
              onPress: props.onCreate,
            }}
          />
        </>
      }
      master={positionList(props, messages)}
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

function positionList(props: Props, messages: Messages): ReactNode {
  const list = props.state.list;
  switch (list.kind) {
    case "loading":
      return (
        <OrgItemList
          label={messages.positions.list}
          emptyText={messages.positions.empty}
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
          title={messages.positions.emptyTitle}
          message={messages.positions.emptyMessage}
          action={{ label: messages.positions.create, onPress: props.onCreate }}
        />
      );
    case "loaded":
      return (
        <OrgItemList
          label={messages.positions.list}
          emptyText={messages.positions.empty}
          items={list.positions.map((position) => ({
            id: position.id,
            label: position.displayName,
            actions: permissionsAction(position, props.permissions, messages),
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
      return nothingSelected(state.list, messages);
    case "existing":
      return (
        <>
          <AtomText text={state.detail.displayName} font="title" element="h2" />
          <OrgDataSection
            title={messages.positions.details}
            rows={[
              {
                label: messages.common.displayName,
                value: state.detail.displayName,
              },
            ]}
            action={{ label: messages.common.edit, onPress: props.onRename }}
          />
          <OrgDangerZone
            title={messages.common.dangerZone}
            rows={[
              {
                title: messages.positions.delete,
                description: messages.positions.deleteHint,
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

function nothingSelected(
  list: PositionListState,
  messages: Messages,
): ReactNode {
  switch (list.kind) {
    case "empty":
    case "failed":
      return null;
    case "loading":
    case "loaded":
      return (
        <OrgEmptyState
          glyph={glyphs.info}
          title={messages.common.nothingSelectedTitle}
          message={messages.common.nothingSelectedMessage}
        />
      );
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
          title={messages.positions.newTitle}
          fields={nameField(state.dialog.form, props, messages)}
        />
      );
    case "rename":
      return (
        <OrgEditDialog
          {...edit}
          title={messages.positions.editTitle}
          fields={nameField(state.dialog.form, props, messages)}
        />
      );
    case "delete":
      return (
        <OrgConfirmDialog
          isOpen={true}
          title={messages.positions.deleteTitle}
          description={messages.positions.deleteDescription(state.dialog.name)}
          confirmLabel={messages.common.delete}
          cancelLabel={messages.common.cancel}
          confirmState={state.busy}
          onConfirm={props.onDialogSubmit}
          onClose={props.onDialogClose}
        />
      );
  }
}

function nameField(
  form: PositionForm,
  props: Props,
  messages: Messages,
): ReactNode {
  return (
    <MolTextField
      label={messages.common.displayName}
      value={form.displayName}
      onChange={props.onDisplayNameChange}
      autoComplete="off"
      isRequired={true}
      error={fieldError(form.nameProblem, messages.common.nameMissing)}
    />
  );
}

function pageNotice(state: PositionsState, messages: Messages): ReactNode {
  switch (state.dialog.kind) {
    case "none":
    case "delete":
      return changeNotice(state.notice, messages);
    case "create":
    case "rename":
      return null;
  }
}

function permissionsAction(
  position: { readonly id: string; readonly displayName: string },
  permissions: PermissionsOffer,
  messages: Messages,
): ItemListItem["actions"] {
  switch (permissions.kind) {
    case "hidden":
      return undefined;
    case "offered":
      return {
        label: messages.positions.actions(position.displayName),
        groups: [
          [
            {
              id: "permissions",
              label: messages.positions.permissions,
              onAction: () => permissions.onOpen(position.id),
            },
          ],
        ],
      };
  }
}
