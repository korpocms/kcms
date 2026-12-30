import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomBadge } from "../../../../design-system/atoms/badge/atom-badge.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomColourBand } from "../../../../design-system/atoms/colour-band/atom-colour-band.tsx";
import { AtomColourInput } from "../../../../design-system/atoms/colour-input/atom-colour-input.tsx";
import { AtomSwatch } from "../../../../design-system/atoms/swatch/atom-swatch.tsx";
import type { TableColumn } from "../../../../design-system/atoms/table/atom-table.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolCheckboxField } from "../../../../design-system/molecules/checkbox-field/mol-checkbox-field.tsx";
import { MolFieldGroup } from "../../../../design-system/molecules/field-group/mol-field-group.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgDataTable } from "../../../../design-system/organisms/data-table/org-data-table.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import type { TitleLeading } from "../../../../design-system/organisms/page-header/org-title-leading.tsx";
import {
  OrgRecordPanel,
  type RecordPanelMenuAction,
} from "../../../../design-system/organisms/record-panel/org-record-panel.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { organizationsMessages } from "../messages/organizations-messages";
import type { MaybeText } from "./directory-view";

/** The drawing colour of a colour: a CSS colour, or missing. */
export type PaletteSwatch =
  | { readonly kind: "drawn"; readonly colour: string }
  | { readonly kind: "missing" };

/**
 * A colour of the palette in the list: its drawing colour, name, other
 * spellings, the phrase it forms as a Grund, such as "auf weißem Grund",
 * and how many organizations use it.
 */
export type PaletteRow = {
  readonly id: string;
  readonly name: string;
  readonly swatch: PaletteSwatch;
  readonly aliases: MaybeText;
  readonly groundPhrase: string;
  readonly usage: number;
};

/** The list: loading, failed, empty, or the colours by name. */
export type PaletteListState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "empty" }
  | { readonly kind: "loaded"; readonly rows: readonly PaletteRow[] };

/**
 * The chosen colour with a sample band of it beside a contrasting colour
 * and the band's text, its spellings, the phrases it forms as Grund and
 * Perkussion, its drawing colour, and how many organizations use it.
 */
export type PaletteRecord = {
  readonly id: string;
  readonly name: string;
  readonly swatch: PaletteSwatch;
  readonly sample: {
    readonly parts: readonly {
      readonly units: number;
      readonly colour: string | null;
    }[];
    readonly text: string;
  };
  readonly aliases: MaybeText;
  readonly groundPhrase: string;
  readonly percussionPhrase: string;
  readonly usage: number;
};

/**
 * The record panel: closed while nothing is chosen, the chosen colour is
 * gone, or its record.
 */
export type PaletteDetailState =
  | { readonly kind: "none" }
  | { readonly kind: "gone" }
  | { readonly kind: "loaded"; readonly record: PaletteRecord };

/**
 * A colour as the editor holds it: its texts as typed, its spellings
 * separated by commas, and its drawing colour, empty while missing.
 */
export type ColourEditForm = {
  readonly name: string;
  readonly aliases: string;
  readonly adjective: string;
  readonly invariable: boolean;
  readonly drawing: string;
};

/** The fields of the colour editor that hold typed text. */
export type ColourEditTextField = "name" | "aliases" | "adjective" | "drawing";

/**
 * What is wrong with the colour editor before it is sent, or after the
 * server refused it: a missing name or adjective, a name or spelling of
 * another colour, and a drawing colour that is not "#RRGGBB".
 */
export type ColourEditProblems = {
  readonly name: "none" | "missing" | "taken";
  readonly aliases: "none" | "taken";
  readonly adjective: "none" | "missing";
  readonly drawing: "none" | "invalid";
};

/**
 * The one colour editor, for a new colour and for the chosen one: the
 * form, its problems, the phrases its adjective forms, none while it is
 * blank, and the colour its picker shows.
 */
export type PaletteEditor = {
  readonly mode: "create" | "change";
  readonly form: ColourEditForm;
  readonly problems: ColourEditProblems;
  readonly phrases:
    | { readonly kind: "none" }
    | {
        readonly kind: "phrases";
        readonly ground: string;
        readonly percussion: string;
      };
  readonly picker: string;
};

/** The popup that is open: none, the editor, or the question before deleting. */
export type PaletteDialog =
  | { readonly kind: "none" }
  | ({ readonly kind: "edit" } & PaletteEditor)
  | { readonly kind: "delete"; readonly name: string };

/**
 * A change that went wrong and stays until the next one: the colour is
 * gone, an organization uses it by now, or the change failed.
 */
export type PaletteNotice = "none" | "gone" | "in-use" | "failed";

/** The success toast of the last change: what it did, and a new key. */
export type PaletteToast =
  | { readonly kind: "none" }
  | { readonly kind: "saved" | "deleted"; readonly key: number };

/** What the palette shows. */
export type PaletteState = {
  readonly list: PaletteListState;
  readonly selectedId: string | undefined;
  readonly detail: PaletteDetailState;
  readonly dialog: PaletteDialog;
  readonly notice: PaletteNotice;
  readonly toast: PaletteToast;
  readonly busy: ButtonState;
};

type Messages = (typeof organizationsMessages)["de-DE"]["palette"];

type Props = {
  state: PaletteState;
  /** Returns to the organizations. */
  onBack: () => void;
  onSelect: (id: string) => void;
  onDetailClose: () => void;
  onCreate: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onFieldChange: (field: ColourEditTextField, value: string) => void;
  onInvariableChange: (invariable: boolean) => void;
  onDialogSubmit: () => void;
  onDialogClose: () => void;
};

/**
 * The palette the organizations' colours come from (PRD 015): every
 * colour with its drawing colour, spellings, adjective, and how many
 * organizations use it. A colour without a drawing colour is hatched and
 * marked. The chosen one opens beside the list; the same editor adds a
 * colour and changes the chosen one, and a colour no organization uses
 * can be deleted after asking.
 */
export function PaletteView(props: Props): ReactElement {
  const messages = useMessages(organizationsMessages).palette;
  return (
    <TemplateCollection
      header={{
        title: messages.title,
        description: messages.description,
        back: { label: messages.back, onPress: props.onBack },
        count: count(props.state.list, messages),
        primaryAction: { label: messages.create, onPress: props.onCreate },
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

function count(list: PaletteListState, messages: Messages): string | undefined {
  switch (list.kind) {
    case "loading":
    case "failed":
    case "empty":
      return undefined;
    case "loaded":
      return messages.count(list.rows.length);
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
          glyph={glyphs.handshake}
          title={messages.emptyTitle}
          message={messages.emptyMessage}
          action={{ label: messages.create, onPress: props.onCreate }}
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
              swatch(row.swatch),
              nameCell(row, messages),
              maybeText(row.aliases, messages),
              row.groundPhrase,
              String(row.usage),
            ],
          }))}
          onRowAction={props.onSelect}
        />
      );
  }
}

function columns(messages: Messages): readonly TableColumn[] {
  return [
    { id: "swatch", label: messages.columns.swatch },
    { id: "name", label: messages.columns.name, isRowHeader: true },
    { id: "aliases", label: messages.columns.aliases },
    { id: "adjective", label: messages.columns.adjective },
    { id: "usage", label: messages.columns.usage },
  ];
}

// A colour without a drawing colour is hatched, as on a band.
function swatch(colour: PaletteSwatch): ReactNode {
  switch (colour.kind) {
    case "drawn":
      return <AtomSwatch color={{ css: colour.colour }} shape="area" />;
    case "missing":
      return <AtomSwatch color="muted" shape="area" pattern="hatched" />;
  }
}

// A missing drawing colour is marked beside the name, so it gets filled in.
function nameCell(row: PaletteRow, messages: Messages): ReactNode {
  switch (row.swatch.kind) {
    case "drawn":
      return <AtomText text={row.name} font="body" />;
    case "missing":
      return (
        <>
          <AtomText text={row.name} font="body" />{" "}
          <AtomBadge label={messages.drawingMissing} tone="warning" />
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
          description={messages.usedIn(record.usage)}
          leading={leading(record)}
          primaryAction={{
            label: messages.edit,
            onPress: props.onEdit,
            state: props.state.busy,
          }}
          menu={{
            label: messages.actions(record.name),
            actions: [deleteAction(record, props, messages)],
          }}
        >
          {panelNotice(props.state, messages)}
          <OrgDataSection
            title={messages.sample}
            rows={[
              {
                label: messages.aliases,
                value: maybeText(record.aliases, messages),
              },
              {
                label: messages.inText,
                value: messages.phrases(
                  record.groundPhrase,
                  record.percussionPhrase,
                ),
              },
              {
                label: messages.drawing,
                value: drawingText(record.swatch, messages),
              },
              {
                label: messages.usage,
                value: messages.usedIn(record.usage),
              },
            ]}
            content={
              <>
                <AtomColourBand
                  segments={record.sample.parts}
                  label={record.sample.text}
                  size="m"
                />
                <AtomText text={record.sample.text} font="body" />
              </>
            }
          />
        </OrgRecordPanel>
      );
    }
  }
}

// The colour itself leads the title, as a band of one stripe.
function leading(record: PaletteRecord): TitleLeading {
  return {
    kind: "band",
    segments: [{ units: 1, colour: drawingOf(record.swatch) }],
    label: record.name,
  };
}

function drawingOf(colour: PaletteSwatch): string | null {
  switch (colour.kind) {
    case "drawn":
      return colour.colour;
    case "missing":
      return null;
  }
}

function drawingText(colour: PaletteSwatch, messages: Messages): string {
  switch (colour.kind) {
    case "drawn":
      return colour.colour;
    case "missing":
      return messages.missing;
  }
}

// A colour in use stays; the menu says why.
function deleteAction(
  record: PaletteRecord,
  props: Props,
  messages: Messages,
): RecordPanelMenuAction {
  const action = {
    label: messages.delete,
    onPress: props.onDelete,
    isDanger: true,
  };
  switch (record.usage === 0) {
    case true:
      return action;
    case false:
      return { ...action, disabledReason: messages.notDeletable(record.usage) };
  }
}

function dialog(props: Props, messages: Messages): ReactNode {
  const state = props.state;
  switch (state.dialog.kind) {
    case "none":
      return null;
    case "edit":
      return (
        <OrgEditDialog
          isOpen={true}
          title={messages.editors[state.dialog.mode]}
          notice={changeNotice(state.notice, messages)}
          fields={editorFields(state.dialog, props, messages)}
          submitLabel={messages.save}
          cancelLabel={messages.cancel}
          submitState={state.busy}
          onSubmit={props.onDialogSubmit}
          onClose={props.onDialogClose}
        />
      );
    case "delete":
      return (
        <OrgConfirmDialog
          isOpen={true}
          title={messages.deleteTitle}
          description={messages.deleteConsequence(state.dialog.name)}
          confirmLabel={messages.delete}
          cancelLabel={messages.cancel}
          confirmState={state.busy}
          onConfirm={props.onDialogSubmit}
          onClose={props.onDialogClose}
        />
      );
  }
}

function editorFields(
  editor: PaletteEditor,
  props: Props,
  messages: Messages,
): ReactNode {
  const fields = messages.fields;
  const form = editor.form;
  const text = (field: ColourEditTextField) => ({
    value: form[field],
    autoComplete: "off" as const,
    onChange: (value: string) => props.onFieldChange(field, value),
  });
  return (
    <>
      <MolTextField
        {...text("name")}
        label={fields.name}
        isRequired={true}
        error={nameError(editor.problems.name, messages)}
      />
      <MolTextField
        {...text("aliases")}
        label={fields.aliases}
        hint={fields.aliasesHint}
        error={aliasesError(editor.problems.aliases, messages)}
      />
      <MolFieldGroup
        title={fields.adjective}
        fields={
          <>
            <MolTextField
              {...text("adjective")}
              label={fields.adjective}
              hint={fields.adjectiveHint}
              isRequired={true}
              error={adjectiveError(editor.problems.adjective, messages)}
            />
            <MolCheckboxField
              label={fields.invariable}
              isSelected={form.invariable}
              onChange={props.onInvariableChange}
            />
            {phrasePreview(editor.phrases, messages)}
          </>
        }
      />
      <MolFieldGroup
        title={fields.drawing}
        fields={
          <>
            <AtomColourInput
              label={fields.picker}
              value={editor.picker}
              onChange={(value) => props.onFieldChange("drawing", value)}
            />
            <MolTextField
              {...text("drawing")}
              label={fields.hex}
              hint={fields.hexHint}
              error={drawingError(editor.problems.drawing, messages)}
            />
            <AtomText
              text={fields.drawingHint}
              font="body-small"
              color="muted"
            />
          </>
        }
      />
    </>
  );
}

function phrasePreview(
  phrases: PaletteEditor["phrases"],
  messages: Messages,
): ReactNode {
  switch (phrases.kind) {
    case "none":
      return null;
    case "phrases":
      return (
        <AtomText
          text={messages.fields.preview(
            messages.phrases(phrases.ground, phrases.percussion),
          )}
          font="body"
          color="muted"
        />
      );
  }
}

function nameError(
  problem: ColourEditProblems["name"],
  messages: Messages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "missing":
      return messages.problems.missing;
    case "taken":
      return messages.problems.nameTaken;
  }
}

function aliasesError(
  problem: ColourEditProblems["aliases"],
  messages: Messages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "taken":
      return messages.problems.aliasTaken;
  }
}

function adjectiveError(
  problem: ColourEditProblems["adjective"],
  messages: Messages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "missing":
      return messages.problems.missing;
  }
}

function drawingError(
  problem: ColourEditProblems["drawing"],
  messages: Messages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "invalid":
      return messages.problems.invalidDrawing;
  }
}

/**
 * Refusals and failures of the editor appear in it; those of deleting,
 * whose question closes, appear in the record panel, or above the list
 * while no colour is chosen.
 */
function pageNotice(state: PaletteState, messages: Messages): ReactNode {
  switch (state.dialog.kind) {
    case "edit":
      return null;
    case "none":
    case "delete":
      switch (state.detail.kind) {
        case "none":
          return changeNotice(state.notice, messages);
        case "gone":
        case "loaded":
          return null;
      }
  }
}

function panelNotice(state: PaletteState, messages: Messages): ReactNode {
  switch (state.dialog.kind) {
    case "edit":
      return null;
    case "none":
    case "delete":
      return changeNotice(state.notice, messages);
  }
}

function changeNotice(notice: PaletteNotice, messages: Messages): ReactNode {
  switch (notice) {
    case "none":
      return null;
    case "gone":
      return <MolNotice tone="danger" text={messages.notices.gone} />;
    case "in-use":
      return <MolNotice tone="danger" text={messages.notices.inUse} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.notices.failed} />;
  }
}

function toastState(toast: PaletteToast, messages: Messages): ToastState {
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
