import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomBadge } from "../../../../design-system/atoms/badge/atom-badge.tsx";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import { AtomFilterMenu } from "../../../../design-system/atoms/filter-menu/atom-filter-menu.tsx";
import { AtomModal } from "../../../../design-system/atoms/modal/atom-modal.tsx";
import type { TableColumn } from "../../../../design-system/atoms/table/atom-table.tsx";
import { MolCheckboxField } from "../../../../design-system/molecules/checkbox-field/mol-checkbox-field.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import { OrgDangerZone } from "../../../../design-system/organisms/danger-zone/org-danger-zone.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgDataTable } from "../../../../design-system/organisms/data-table/org-data-table.tsx";
import type { ItemListFilter } from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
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
        readonly abbreviation: string | null;
        readonly isCharge: boolean;
        readonly isArchived: boolean;
      }[];
    };

/**
 * A new or existing position as typed: a Charge or an Amt ("office").
 * Only a Charge has a Kürzel.
 */
export type PositionForm = {
  readonly displayName: string;
  readonly abbreviation: string;
  readonly kind: "charge" | "office";
  readonly nameProblem: FieldProblem;
  readonly abbreviationProblem: FieldProblem;
};

/**
 * The details: nothing chosen, or the chosen position.
 */
export type PositionDetailState =
  | { readonly kind: "none" }
  | {
      readonly kind: "existing";
      readonly displayName: string;
      readonly abbreviation: string | null;
      readonly isCharge: boolean;
      readonly isArchived: boolean;
    };

/**
 * The open dialog: none, creating, duplicating, or renaming a position,
 * or confirming that it is deleted. A duplicate asks only for its name
 * and keeps the rest of the position it copies.
 */
export type PositionDialogState =
  | { readonly kind: "none" }
  | { readonly kind: "create"; readonly form: PositionForm }
  | { readonly kind: "duplicate"; readonly form: PositionForm }
  | { readonly kind: "rename"; readonly form: PositionForm }
  | { readonly kind: "delete"; readonly name: string };

export const POSITION_KINDS = ["charge", "office"] as const;

export const POSITION_STATES = ["active", "archived"] as const;

/**
 * Which positions the list shows: those of the chosen kinds, Chargen or
 * Ämter, and of the chosen states, active or archived.
 */
export type PositionFilter = {
  readonly kinds: readonly (typeof POSITION_KINDS)[number][];
  readonly states: readonly (typeof POSITION_STATES)[number][];
};

/** All kinds, active positions only. */
export const DEFAULT_POSITION_FILTER: PositionFilter = {
  kinds: POSITION_KINDS,
  states: ["active"],
};

/**
 * What the position administration shows. The order can only change
 * while the filter shows every active position and no archived one.
 */
export type PositionsState = {
  readonly list: PositionListState;
  readonly filter: PositionFilter;
  readonly selectedId: string | undefined;
  readonly detail: PositionDetailState;
  readonly dialog: PositionDialogState;
  readonly notice: ChangeNotice;
  readonly toast: DoneToast;
  readonly busy: BusyState;
};

type Messages = (typeof semestersMessages)["de-DE"];

type Props = {
  state: PositionsState;
  onSelect: (id: string) => void;
  onDetailClose: () => void;
  onCreate: () => void;
  /** Opens the duplicate with the name the copy gets at first. */
  onDuplicate: (displayName: string) => void;
  onRename: () => void;
  onDelete: () => void;
  onFilterChange: (filter: PositionFilter) => void;
  /** Archives the chosen position, or brings an archived one back. */
  onArchive: () => void;
  /** Left out while the filter hides or adds positions to the order. */
  onMove?: (id: string, toIndex: number) => void;
  permissionsSection: (description: string) => ReactNode;
  onDisplayNameChange: (value: string) => void;
  onAbbreviationChange: (value: string) => void;
  onChargeChange: (isCharge: boolean) => void;
  onDialogSubmit: () => void;
  onDialogClose: () => void;
};

/**
 * The positions in their order in a table; the chosen one opens in a
 * side panel, and dialogs change it.
 */
export function PositionsView(props: Props): ReactElement {
  const messages = useMessages(semestersMessages);
  return (
    <TemplateCollection
      header={
        <OrgPageHeader
          title={messages.positions.title}
          description={messages.positions.description}
          primaryAction={{
            label: messages.positions.create,
            onPress: props.onCreate,
          }}
        />
      }
      toolbar={<AtomFilterMenu {...positionFilter(props, messages)} />}
      content={
        <>
          {listNotice(props, messages)}
          {positionTable(props, messages)}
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

function positionTable(props: Props, messages: Messages): ReactNode {
  const list = props.state.list;
  switch (list.kind) {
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
    case "loading":
      return (
        <OrgDataTable
          state="loading"
          label={messages.positions.list}
          loadingLabel={messages.common.loading}
          empty={null}
          columns={positionColumns(messages)}
          rows={[]}
        />
      );
    case "loaded":
      return (
        <OrgDataTable
          state="loaded"
          label={messages.positions.list}
          loadingLabel={messages.common.loading}
          empty={messages.positions.empty}
          columns={positionColumns(messages)}
          rows={list.positions.map((position) => ({
            id: position.id,
            cells: [
              <>
                {position.displayName}
                {archivedBadge(position.isArchived, messages)}
              </>,
              kindLabel(position.isCharge, messages),
              position.abbreviation,
            ],
          }))}
          onRowAction={props.onSelect}
          onMove={props.onMove}
          moveLabel={messages.positions.order}
        />
      );
  }
}

function positionColumns(messages: Messages): readonly TableColumn[] {
  return [
    { id: "name", label: messages.common.displayName },
    { id: "kind", label: messages.positions.kind },
    { id: "abbreviation", label: messages.positions.abbreviation },
  ];
}

function archivedBadge(isArchived: boolean, messages: Messages): ReactNode {
  switch (isArchived) {
    case true:
      return <AtomBadge label={messages.positions.archived} tone="neutral" />;
    case false:
      return null;
  }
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
      const copyName = messages.positions.copyName(detail.displayName);
      return (
        <AtomModal
          isOpen={true}
          title={detail.displayName}
          presentation="side-panel"
          onClose={props.onDetailClose}
          footer={
            <>
              <AtomButton
                label={messages.positions.duplicate}
                appearance="secondary"
                onPress={() => props.onDuplicate(copyName)}
              />
              <AtomButton
                label={archiveLabel(detail.isArchived, messages)}
                appearance="secondary"
                onPress={props.onArchive}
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
          {detailContent(detail, props, messages)}
        </AtomModal>
      );
    }
  }
}

function positionFilter(props: Props, messages: Messages): ItemListFilter {
  const filter = props.state.filter;
  return {
    label: messages.common.filter,
    only: messages.common.onlyFilter,
    sections: [
      {
        kind: "multi",
        id: "kind",
        title: messages.positions.kind,
        selectedIds: filter.kinds,
        defaultIds: DEFAULT_POSITION_FILTER.kinds,
        options: POSITION_KINDS.map((kind) => ({
          id: kind,
          label: filterKindLabel(kind, messages),
        })),
        onChange: (ids) =>
          props.onFilterChange({
            ...filter,
            kinds: POSITION_KINDS.filter((kind) => ids.includes(kind)),
          }),
      },
      {
        kind: "multi",
        id: "state",
        title: messages.common.shown,
        selectedIds: filter.states,
        defaultIds: DEFAULT_POSITION_FILTER.states,
        options: POSITION_STATES.map((state) => ({
          id: state,
          label: stateLabel(state, messages),
        })),
        onChange: (ids) =>
          props.onFilterChange({
            ...filter,
            states: POSITION_STATES.filter((state) => ids.includes(state)),
          }),
      },
    ],
    reset: {
      label: messages.common.resetFilter,
      onReset: () => props.onFilterChange(DEFAULT_POSITION_FILTER),
    },
  };
}

function filterKindLabel(
  kind: PositionFilter["kinds"][number],
  messages: Messages,
): string {
  switch (kind) {
    case "charge":
      return messages.positions.charges;
    case "office":
      return messages.positions.offices;
  }
}

function stateLabel(
  state: PositionFilter["states"][number],
  messages: Messages,
): string {
  switch (state) {
    case "active":
      return messages.positions.activePositions;
    case "archived":
      return messages.positions.archivedPositions;
  }
}

function detailContent(
  detail: Extract<PositionDetailState, { kind: "existing" }>,
  props: Props,
  messages: Messages,
): ReactNode {
  return (
    <>
      {archivedNotice(detail.isArchived, messages)}
      <OrgDataSection
        title={messages.positions.details}
        rows={[
          { label: messages.common.displayName, value: detail.displayName },
          ...abbreviationRows(detail.abbreviation, messages),
          {
            label: messages.positions.kind,
            value: kindLabel(detail.isCharge, messages),
          },
        ]}
        action={editAction(detail.isArchived, props, messages)}
      />
      {props.permissionsSection(messages.positions.permissionsDescription)}
      <OrgDangerZone
        title={messages.common.dangerZone}
        rows={[
          {
            title: messages.positions.delete,
            description: messages.positions.deleteHint,
            action: {
              label: messages.common.delete,
              onPress: props.onDelete,
              state: dangerState(props.state.busy),
            },
          },
        ]}
      />
    </>
  );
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
          fields={formFields(state.dialog.form, props, messages)}
        />
      );
    case "duplicate":
      return (
        <OrgEditDialog
          {...edit}
          title={messages.positions.duplicateTitle}
          fields={nameField(state.dialog.form, props, messages)}
        />
      );
    case "rename":
      return (
        <OrgEditDialog
          {...edit}
          title={messages.positions.editTitle}
          fields={formFields(state.dialog.form, props, messages)}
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

function formFields(
  form: PositionForm,
  props: Props,
  messages: Messages,
): ReactNode {
  return (
    <>
      {nameField(form, props, messages)}
      <MolCheckboxField
        label={messages.positions.charge}
        hint={messages.positions.chargeHint}
        isSelected={isCharge(form.kind)}
        onChange={props.onChargeChange}
      />
      {abbreviationField(form, props, messages)}
    </>
  );
}

function isCharge(kind: PositionForm["kind"]): boolean {
  switch (kind) {
    case "charge":
      return true;
    case "office":
      return false;
  }
}

function abbreviationField(
  form: PositionForm,
  props: Props,
  messages: Messages,
): ReactNode {
  switch (form.kind) {
    case "office":
      return null;
    case "charge":
      return (
        <MolTextField
          label={messages.positions.abbreviation}
          value={form.abbreviation}
          onChange={props.onAbbreviationChange}
          autoComplete="off"
          isRequired={true}
          hint={messages.positions.abbreviationHint}
          error={fieldError(
            form.abbreviationProblem,
            messages.positions.abbreviationMissing,
          )}
        />
      );
  }
}

/** The Kürzel row, left out for a position without one. */
function abbreviationRows(
  abbreviation: string | null,
  messages: Messages,
): { label: string; value: string }[] {
  return [abbreviation]
    .filter((value) => value !== null)
    .map((value) => ({ label: messages.positions.abbreviation, value }));
}

function kindLabel(isCharge: boolean, messages: Messages): string {
  switch (isCharge) {
    case true:
      return messages.positions.charge;
    case false:
      return messages.positions.office;
  }
}

function pageNotice(state: PositionsState, messages: Messages): ReactNode {
  switch (state.dialog.kind) {
    case "none":
    case "delete":
      return changeNotice(state.notice, messages);
    case "create":
    case "duplicate":
    case "rename":
      return null;
  }
}

function archivedNotice(isArchived: boolean, messages: Messages): ReactNode {
  switch (isArchived) {
    case true:
      return <MolNotice tone="info" text={messages.positions.archivedNotice} />;
    case false:
      return null;
  }
}

function archiveLabel(isArchived: boolean, messages: Messages): string {
  switch (isArchived) {
    case true:
      return messages.positions.restore;
    case false:
      return messages.positions.archive;
  }
}

/** An archived position is no longer changed, so it offers no edit. */
function editAction(
  isArchived: boolean,
  props: Props,
  messages: Messages,
): { label: string; onPress: () => void } | undefined {
  switch (isArchived) {
    case true:
      return undefined;
    case false:
      return { label: messages.common.edit, onPress: props.onRename };
  }
}
