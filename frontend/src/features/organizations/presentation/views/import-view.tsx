import type { ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomModal } from "../../../../design-system/atoms/modal/atom-modal.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { MolDropZone } from "../../../../design-system/molecules/drop-zone/mol-drop-zone.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import {
  type DashboardFigure,
  type DashboardPanel,
  OrgDashboard,
} from "../../../../design-system/organisms/dashboard/org-dashboard.tsx";
import { OrgItemList } from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import { organizationsMessages } from "../messages/organizations-messages";

/** A field of an organization, as an import names what it changes. */
export type ImportFieldId =
  | "name"
  | "abbreviation"
  | "type"
  | "umbrella"
  | "umbrellaNumber"
  | "city"
  | "addressExtra"
  | "street"
  | "postalCode"
  | "locality"
  | "phone"
  | "email"
  | "website"
  | "founded"
  | "motto"
  | "colourVerse"
  | "anthem"
  | "foxVerse"
  | "status"
  | "mother"
  | "mergedInto"
  | "colours";

/** Why the server refused the file. */
export type ImportFileProblem =
  | "not-json"
  | "unknown-format"
  | "unsupported-version"
  | "missing-field"
  | "wrong-type"
  | "invalid-value"
  | "duplicate-key";

/** An entry of the file: its key, its type and name, and its city. */
export type ImportRow = {
  readonly key: string;
  readonly title: string;
  readonly city: string;
};

/**
 * What the import would do: the entries it adds, the ambiguous ones too,
 * those it changes with their changed fields, the entries without a
 * source it takes over with the fields it clears, the ambiguous ones, how
 * many stay unchanged, the colours the palette does not know, and the
 * references to keys no organization has.
 */
export type ImportPreviewRows = {
  readonly added: readonly ImportRow[];
  readonly changed: readonly (ImportRow & {
    readonly fields: readonly ImportFieldId[];
  })[];
  readonly takenOver: readonly (ImportRow & {
    readonly cleared: readonly ImportFieldId[];
  })[];
  readonly ambiguous: readonly ImportRow[];
  readonly unchanged: number;
  readonly unknownColours: readonly string[];
  readonly unresolved: readonly {
    readonly key: string;
    readonly field: "mother" | "mergedInto";
    readonly missing: string;
  }[];
};

/** What the pick step tells: nothing, a refused file, or a failure. */
export type ImportPickProblem =
  | { readonly kind: "none" }
  | {
      readonly kind: "invalid";
      readonly reason: ImportFileProblem;
      readonly path: string;
    }
  | { readonly kind: "failed" };

/**
 * The import dialog: closed; the pick step with what went wrong with the
 * last file; the chosen file being checked; its preview, with whether
 * "Importieren" can be pressed or is running and whether the import
 * failed; or what the import did.
 */
export type ImportState =
  | { readonly kind: "closed" }
  | { readonly kind: "pick"; readonly problem: ImportPickProblem }
  | { readonly kind: "previewing"; readonly fileName: string }
  | {
      readonly kind: "preview";
      readonly fileName: string;
      readonly preview: ImportPreviewRows;
      readonly apply: ButtonState;
      readonly problem: "none" | "failed";
    }
  | {
      readonly kind: "done";
      readonly added: number;
      readonly changed: number;
      readonly takenOver: number;
      readonly coloursAdded: readonly string[];
    };

/** What the management of the register passes on to the import dialog. */
export type ImportProps = {
  readonly state: ImportState;
  /** Opens the dialog at its pick step. */
  readonly onOpen: () => void;
  readonly onFiles: (files: readonly File[]) => void;
  readonly onApply: () => void;
  /** Goes back to the pick step for another file. */
  readonly onOtherFile: () => void;
  /** Closes the dialog and opens the palette of the colours. */
  readonly onOpenPalette: () => void;
  readonly onClose: () => void;
};

type Messages = (typeof organizationsMessages)["de-DE"]["import"];

type Preview = Extract<ImportState, { kind: "preview" }>;

/**
 * The import from a file in the KCMS format (PRD 015), as a dialog over
 * the management of the register: a drop zone takes one file, which the
 * server checks and previews without saving anything; the preview counts
 * the new, changed, taken over, and unchanged entries, lists the new and
 * changed ones, and warns about each entry added by hand that the file
 * replaces; "Importieren" saves it, "Andere Datei" goes back. A refused
 * file names the place in it and why.
 */
export function ImportView(props: ImportProps): ReactNode {
  const messages = useMessages(organizationsMessages).import;
  const state = props.state;
  switch (state.kind) {
    case "closed":
      return null;
    case "pick":
      return (
        <AtomModal
          isOpen
          title={messages.title}
          description={messages.pickDescription}
          onClose={props.onClose}
          footer={
            <AtomButton
              label={messages.cancel}
              appearance="secondary"
              onPress={props.onClose}
            />
          }
        >
          {pickProblem(state.problem, messages)}
          <MolDropZone
            text={messages.dropText}
            pickLabel={messages.pick}
            dropText={messages.dropping}
            limit={messages.limit}
            accept="any"
            onAdd={props.onFiles}
          />
        </AtomModal>
      );
    case "previewing":
      return (
        <AtomModal
          isOpen
          title={messages.title}
          onClose={props.onClose}
          footer={
            <AtomButton
              label={messages.cancel}
              appearance="secondary"
              onPress={props.onClose}
            />
          }
        >
          <AtomSkeleton
            shape="block"
            label={messages.reading(state.fileName)}
          />
        </AtomModal>
      );
    case "preview":
      return (
        <AtomModal
          isOpen
          presentation="side-panel"
          title={messages.title}
          description={messages.previewDescription(state.fileName)}
          onClose={props.onClose}
          footer={
            <>
              <AtomButton
                label={messages.otherFile}
                appearance="secondary"
                state={otherFileState(state.apply)}
                onPress={props.onOtherFile}
              />
              <AtomButton
                label={messages.apply}
                state={state.apply}
                onPress={props.onApply}
              />
            </>
          }
        >
          {applyProblem(state, messages)}
          {previewNotices(state.preview, messages)}
          <OrgDashboard
            figuresTitle={messages.figures}
            figures={figures(state.preview, messages)}
            panelsTitle={messages.entries}
            panels={panels(state.preview, messages)}
          />
        </AtomModal>
      );
    case "done":
      return (
        <AtomModal
          isOpen
          title={messages.doneTitle}
          onClose={props.onClose}
          footer={<AtomButton label={messages.close} onPress={props.onClose} />}
        >
          <AtomText
            text={messages.done(state.added, state.changed, state.takenOver)}
            font="body"
            element="p"
          />
          {coloursAdded(state.coloursAdded, props, messages)}
        </AtomModal>
      );
  }
}

function pickProblem(
  problem: ImportPickProblem,
  messages: Messages,
): ReactNode {
  switch (problem.kind) {
    case "none":
      return null;
    case "invalid":
      return (
        <MolNotice
          tone="danger"
          text={messages.invalid(
            problem.path,
            messages.reasons[problem.reason],
          )}
        />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.failed} />;
  }
}

function applyProblem(state: Preview, messages: Messages): ReactNode {
  switch (state.problem) {
    case "none":
      return null;
    case "failed":
      return <MolNotice tone="danger" text={messages.failed} />;
  }
}

// While the import runs, the file stays.
function otherFileState(apply: ButtonState): ButtonState {
  switch (apply) {
    case "pending":
      return "disabled";
    case "enabled":
    case "disabled":
      return "enabled";
  }
}

function figures(
  preview: ImportPreviewRows,
  messages: Messages,
): readonly DashboardFigure[] {
  return [
    figure("added", messages.added, preview.added.length),
    figure("changed", messages.changed, preview.changed.length),
    figure("takenOver", messages.takenOver, preview.takenOver.length),
    figure("unchanged", messages.unchanged, preview.unchanged),
  ];
}

function figure(id: string, label: string, value: number): DashboardFigure {
  return { id, label, value: String(value) };
}

// A reference is told by its entry and its field.
function referenceKey(
  reference: ImportPreviewRows["unresolved"][number],
): string {
  return `${reference.key}-${reference.field}`;
}

// The warnings come first: each entry added by hand the file replaces.
function previewNotices(
  preview: ImportPreviewRows,
  messages: Messages,
): ReactNode {
  return (
    <>
      {nothingChanges(preview, messages)}
      {preview.takenOver.map((takeover) => (
        <MolNotice
          key={takeover.key}
          tone="danger"
          text={messages.takeover(
            messages.entry(takeover.title, takeover.city),
            takeover.cleared.map((field) => messages.fields[field]),
          )}
        />
      ))}
      {ambiguous(preview.ambiguous, messages)}
      {unknownColours(preview.unknownColours, messages)}
      {preview.unresolved.map((reference) => (
        <MolNotice
          key={referenceKey(reference)}
          tone="info"
          text={messages.unresolved(
            reference.key,
            messages.fields[reference.field],
            reference.missing,
          )}
        />
      ))}
    </>
  );
}

function nothingChanges(
  preview: ImportPreviewRows,
  messages: Messages,
): ReactNode {
  const changes =
    preview.added.length + preview.changed.length + preview.takenOver.length;
  switch (changes === 0) {
    case true:
      return <MolNotice tone="info" text={messages.nothingChanges} />;
    case false:
      return null;
  }
}

function ambiguous(rows: readonly ImportRow[], messages: Messages): ReactNode {
  switch (rows.length === 0) {
    case true:
      return null;
    case false:
      return (
        <MolNotice
          tone="info"
          text={messages.ambiguous(
            rows.map((row) => messages.entry(row.title, row.city)),
          )}
        />
      );
  }
}

function unknownColours(
  colours: readonly string[],
  messages: Messages,
): ReactNode {
  switch (colours.length === 0) {
    case true:
      return null;
    case false:
      return <MolNotice tone="info" text={messages.unknownColours(colours)} />;
  }
}

// Only lists with entries show.
function panels(
  preview: ImportPreviewRows,
  messages: Messages,
): readonly DashboardPanel[] {
  return [
    ...panel(
      "added",
      messages.addedList,
      preview.added.map((row) => ({
        id: row.key,
        label: row.title,
        detail: row.city,
      })),
    ),
    ...panel(
      "changed",
      messages.changedList,
      preview.changed.map((row) => ({
        id: row.key,
        label: row.title,
        detail: messages.entry(
          row.city,
          messages.fieldList(row.fields.map((field) => messages.fields[field])),
        ),
      })),
    ),
  ];
}

function panel(
  id: string,
  title: string,
  items: readonly { id: string; label: string; detail: string }[],
): readonly DashboardPanel[] {
  switch (items.length === 0) {
    case true:
      return [];
    case false:
      return [
        {
          id,
          title,
          content: (
            <OrgItemList label={title} items={items} emptyText={title} />
          ),
        },
      ];
  }
}

function coloursAdded(
  colours: readonly string[],
  props: ImportProps,
  messages: Messages,
): ReactNode {
  switch (colours.length === 0) {
    case true:
      return null;
    case false:
      return (
        <>
          <MolNotice tone="info" text={messages.coloursAdded(colours)} />
          <AtomButton
            label={messages.fillDrawings}
            appearance="secondary"
            onPress={props.onOpenPalette}
          />
        </>
      );
  }
}
