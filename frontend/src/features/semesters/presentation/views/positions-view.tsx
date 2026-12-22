import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { MolCheckboxField } from "../../../../design-system/molecules/checkbox-field/mol-checkbox-field.tsx";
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
  type ItemListFilter,
  type ItemListItem,
  OrgItemList,
} from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import {
  OrgPageHeader,
  type PageHeaderAction,
} from "../../../../design-system/organisms/page-header/org-page-header.tsx";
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

/**
 * Which positions the list shows: all, only Chargen, or only Ämter, and
 * whether archived ones are among them. The first value of each is the
 * default.
 */
export type PositionFilter = {
  readonly kind: "all" | "charge" | "office";
  readonly shown: "active" | "all";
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
  navigation: ReactNode;
  onSelect: (id: string) => void;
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
            secondaryActions={duplicateAction(props, messages)}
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
            detail: summary(position, messages),
            badges: archivedBadges(position.isArchived, messages),
          }))}
          selectedId={props.state.selectedId}
          onSelect={props.onSelect}
          onMove={props.onMove}
          filter={positionFilter(props, messages)}
        />
      );
  }
}

function positionFilter(props: Props, messages: Messages): ItemListFilter {
  const filter = props.state.filter;
  const kinds = ["all", "charge", "office"] as const;
  const shown = ["active", "all"] as const;
  return {
    label: messages.common.filter,
    sections: [
      {
        id: "kind",
        title: messages.positions.kind,
        selectedId: filter.kind,
        options: kinds.map((kind) => ({
          id: kind,
          label: filterKindLabel(kind, messages),
          onSelect: () => props.onFilterChange({ ...filter, kind }),
        })),
      },
      {
        id: "shown",
        title: messages.common.shown,
        selectedId: filter.shown,
        options: shown.map((value) => ({
          id: value,
          label: shownLabel(value, messages),
          onSelect: () => props.onFilterChange({ ...filter, shown: value }),
        })),
      },
    ],
    reset: {
      label: messages.common.resetFilter,
      onReset: () => props.onFilterChange({ kind: "all", shown: "active" }),
    },
  };
}

function filterKindLabel(
  kind: PositionFilter["kind"],
  messages: Messages,
): string {
  switch (kind) {
    case "all":
      return messages.positions.allKinds;
    case "charge":
      return messages.positions.charges;
    case "office":
      return messages.positions.offices;
  }
}

function shownLabel(
  shown: PositionFilter["shown"],
  messages: Messages,
): string {
  switch (shown) {
    case "active":
      return messages.positions.activeOnly;
    case "all":
      return messages.positions.withArchived;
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
          {archivedNotice(state.detail.isArchived, messages)}
          <OrgDataSection
            title={messages.positions.details}
            rows={[
              {
                label: messages.common.displayName,
                value: state.detail.displayName,
              },
              ...abbreviationRows(state.detail.abbreviation, messages),
              {
                label: messages.positions.kind,
                value: kindLabel(state.detail.isCharge, messages),
              },
            ]}
            action={editAction(state.detail.isArchived, props, messages)}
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

function summary(
  position: { abbreviation: string | null; isCharge: boolean },
  messages: Messages,
): string {
  return messages.positions.summary(
    kindLabel(position.isCharge, messages),
    position.abbreviation,
  );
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

function duplicateAction(
  props: Props,
  messages: Messages,
): readonly PageHeaderAction[] {
  switch (props.state.detail.kind) {
    case "none":
      return [];
    case "existing": {
      const name = messages.positions.copyName(props.state.detail.displayName);
      return [
        {
          label: messages.positions.duplicate,
          onPress: () => props.onDuplicate(name),
        },
        {
          label: archiveLabel(props.state.detail.isArchived, messages),
          onPress: props.onArchive,
        },
      ];
    }
  }
}

function archivedBadges(
  isArchived: boolean,
  messages: Messages,
): ItemListItem["badges"] {
  switch (isArchived) {
    case true:
      return [{ label: messages.positions.archived, tone: "neutral" }];
    case false:
      return [];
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
