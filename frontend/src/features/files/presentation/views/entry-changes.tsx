import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomModal } from "../../../../design-system/atoms/modal/atom-modal.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolRadioGroup } from "../../../../design-system/molecules/radio-group/mol-radio-group.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgItemList } from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import { OrgNameList } from "../../../../design-system/organisms/name-list/org-name-list.tsx";
import { OrgActionBar } from "../../../../design-system/organisms/action-bar/org-action-bar.tsx";
import type { PageHeaderAction } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { entryChangesMessages } from "../messages/entry-changes-messages";

/**
 * Why renaming, moving, or deleting did not happen: an entry or the
 * target is gone, the user may not write there, a directory would move
 * into itself, a backup runs, an update runs, a folder of the same name
 * is in the way of a move, or another error.
 */
export type ChangeProblem =
  | "none"
  | "gone"
  | "notPermitted"
  | "intoOwnSubtree"
  | "backup"
  | "maintenance"
  | "nameTaken"
  | "failed";

/**
 * What is wrong with the new name of a renamed entry.
 */
export type RenameFieldProblem = "none" | "missing" | "taken" | "invalid";

/**
 * What a move does with a name the target has already: replace the file
 * there, never a folder, or keep both under a numbered name.
 */
export type MoveConflictChoice = "replace" | "keepBoth";

/**
 * The folder picker of a move: where it stands, the top or a directory
 * with the names above it, the folders it offers there, and whether the
 * directory it stands in can take the move, with what the move would
 * change. The moved folders themselves are never offered.
 */
export type MovePicker = {
  readonly location:
    | { readonly kind: "top" }
    | {
        readonly kind: "directory";
        readonly name: string;
        readonly path: readonly string[];
      };
  readonly folders:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | {
        readonly kind: "loaded";
        readonly items: readonly {
          readonly id: string;
          readonly name: string;
        }[];
      };
  readonly target:
    | {
        readonly kind: "unavailable";
        readonly reason: "top" | "readOnly" | "same" | "loading";
      }
    | {
        readonly kind: "chosen";
        readonly name: string;
        readonly preview:
          | { readonly kind: "loading" }
          | { readonly kind: "failed" }
          | {
              readonly kind: "loaded";
              readonly gains: readonly string[];
              readonly loses: readonly string[];
              readonly conflicts:
                | { readonly kind: "none" }
                | { readonly kind: "some"; readonly names: readonly string[] };
            };
      };
};

/**
 * The selected rows, whether the selection mode is on, and the dialog of
 * a change: renaming one entry, moving the chosen ones, of
 * which what names one or counts them, or deleting them after the count
 * of what goes with them. submit is the state of the button that runs
 * the move or the deletion, disabled until it can.
 */
export type ChangesState = {
  readonly selected: readonly string[];
  readonly isSelecting: boolean;
  readonly dialog:
    | { readonly kind: "none" }
    | {
        readonly kind: "rename";
        readonly original: string;
        readonly name: string;
        readonly field: RenameFieldProblem;
        readonly problem: ChangeProblem;
        readonly busy: ButtonState;
      }
    | {
        readonly kind: "move";
        readonly what: { readonly count: number; readonly name: string };
        readonly picker: MovePicker;
        readonly onConflict: MoveConflictChoice;
        readonly problem: ChangeProblem;
        readonly submit: ButtonState;
      }
    | {
        readonly kind: "delete";
        readonly preview:
          | { readonly kind: "loading" }
          | { readonly kind: "failed" }
          | {
              readonly kind: "loaded";
              readonly files: number;
              readonly directories: number;
            };
        readonly problem: ChangeProblem;
        readonly submit: ButtonState;
      };
};

/**
 * The state and the actions of renaming, moving, and deleting.
 */
export type ChangesProps = {
  readonly state: ChangesState;
  readonly onSelectionChange: (ids: readonly string[]) => void;
  readonly onStartSelecting: () => void;
  readonly onStopSelecting: () => void;
  readonly onRename: (id: string) => void;
  readonly onMove: (ids: readonly string[]) => void;
  readonly onDelete: (ids: readonly string[]) => void;
  readonly onNameChange: (name: string) => void;
  readonly onPickerOpen: (id: string) => void;
  readonly onPickerBack: () => void;
  readonly onConflictChoice: (choice: MoveConflictChoice) => void;
  readonly onSubmit: () => void;
  readonly onClose: () => void;
};

type Messages = (typeof entryChangesMessages)["de-DE"];

/** The values of the choice what a move does with a name in the way. */
const CHOICES = { replace: "replace", keepBoth: "keepBoth" } as const;

/**
 * The header action that turns the selection mode on, "Auswählen", or
 * off, "Fertig", which clears the selection; "Auswählen" is disabled
 * unless hasRows.
 */
export function useSelectionAction(
  props: ChangesProps,
): (hasRows: boolean) => PageHeaderAction {
  const messages = useMessages(entryChangesMessages).selection;
  return (hasRows) => {
    switch (props.state.isSelecting) {
      case false:
        return {
          label: messages.start,
          state: enabledIf(hasRows),
          onPress: props.onStartSelecting,
        };
      case true:
        return { label: messages.done, onPress: props.onStopSelecting };
    }
  };
}

function enabledIf(isEnabled: boolean): ButtonState {
  switch (isEnabled) {
    case true:
      return "enabled";
    case false:
      return "disabled";
  }
}

/**
 * The floating bar of the selection mode: what the selected rows can do
 * together, move or delete for good.
 */
export function SelectionBar(props: ChangesProps): ReactNode {
  const messages = useMessages(entryChangesMessages).selection;
  return (
    <OrgActionBar label={messages.label}>
      {selectedActions(props, messages)}
    </OrgActionBar>
  );
}

function selectedActions(
  props: ChangesProps,
  messages: Messages["selection"],
): ReactNode {
  const selected = props.state.selected;
  switch (selected.length > 0) {
    case false:
      return <AtomText text={messages.none} font="body" color="muted" />;
    case true:
      return (
        <>
          <AtomText text={messages.count(selected.length)} font="label" />
          <AtomButton
            label={messages.move}
            appearance="secondary"
            onPress={() => props.onMove(selected)}
          />
          <AtomButton
            label={messages.delete}
            appearance="danger"
            onPress={() => props.onDelete(selected)}
          />
        </>
      );
  }
}

/**
 * The dialog of the change under way, if any.
 */
export function ChangeDialog(props: ChangesProps): ReactNode {
  const messages = useMessages(entryChangesMessages);
  const dialog = props.state.dialog;
  switch (dialog.kind) {
    case "none":
      return null;
    case "rename":
      return (
        <OrgEditDialog
          isOpen={true}
          title={messages.rename.title(dialog.original)}
          notice={notice(dialog.problem, messages.move.backup, messages)}
          fields={
            <MolTextField
              label={messages.rename.name}
              value={dialog.name}
              onChange={props.onNameChange}
              autoComplete="off"
              isRequired={true}
              error={fieldError(dialog.field, messages)}
            />
          }
          submitLabel={messages.rename.submit}
          cancelLabel={messages.cancel}
          submitState={dialog.busy}
          onSubmit={props.onSubmit}
          onClose={props.onClose}
        />
      );
    case "move":
      return moveDialog(dialog, props, messages);
    case "delete":
      return deleteDialog(dialog, props, messages);
  }
}

function moveDialog(
  dialog: Extract<ChangesState["dialog"], { kind: "move" }>,
  props: ChangesProps,
  messages: Messages,
): ReactElement {
  const picker = dialog.picker;
  return (
    <AtomModal
      isOpen={true}
      title={messages.move.title(
        messages.item(dialog.what.count, dialog.what.name),
      )}
      onClose={props.onClose}
      footer={
        <>
          <AtomButton
            label={messages.cancel}
            appearance="quiet"
            onPress={props.onClose}
          />
          <AtomButton
            label={submitLabel(picker.target, messages)}
            state={dialog.submit}
            onPress={props.onSubmit}
          />
        </>
      }
    >
      <AtomText
        text={location(picker.location, messages)}
        font="label"
        element="p"
      />
      <AtomButton
        label={messages.move.back}
        appearance="quiet"
        state={backState(picker.location)}
        onPress={props.onPickerBack}
      />
      {folders(picker.folders, props, messages)}
      {targetContent(picker.target, dialog.onConflict, props, messages)}
      {notice(dialog.problem, messages.move.backup, messages)}
    </AtomModal>
  );
}

function submitLabel(target: MovePicker["target"], messages: Messages): string {
  switch (target.kind) {
    case "unavailable":
      return messages.move.submitShort;
    case "chosen":
      return messages.move.submit(target.name);
  }
}

function backState(where: MovePicker["location"]): ButtonState {
  switch (where.kind) {
    case "top":
      return "disabled";
    case "directory":
      return "enabled";
  }
}

function location(where: MovePicker["location"], messages: Messages): string {
  switch (where.kind) {
    case "top":
      return `${messages.move.target}: ${messages.move.top}`;
    case "directory":
      return `${messages.move.target}: ${[messages.move.top, ...where.path, where.name].join(" / ")}`;
  }
}

function folders(
  list: MovePicker["folders"],
  props: ChangesProps,
  messages: Messages,
): ReactNode {
  switch (list.kind) {
    case "loading":
      return (
        <OrgItemList
          label={messages.move.folders}
          items={[]}
          emptyText={messages.move.noFolders}
          loadingLabel={messages.loading}
        />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.move.loadFailed} />;
    case "loaded":
      return (
        <OrgItemList
          label={messages.move.folders}
          items={list.items.map((item) => ({ id: item.id, label: item.name }))}
          emptyText={messages.move.noFolders}
          action={{ label: messages.move.open, onPress: props.onPickerOpen }}
        />
      );
  }
}

function targetContent(
  target: MovePicker["target"],
  onConflict: MoveConflictChoice,
  props: ChangesProps,
  messages: Messages,
): ReactNode {
  switch (target.kind) {
    case "unavailable":
      return unavailable(target.reason, messages);
    case "chosen":
      return preview(target.preview, onConflict, props, messages);
  }
}

function unavailable(
  reason: Extract<MovePicker["target"], { kind: "unavailable" }>["reason"],
  messages: Messages,
): ReactNode {
  switch (reason) {
    case "loading":
      return null;
    case "top":
      return <MolNotice tone="info" text={messages.move.chooseFolder} />;
    case "readOnly":
      return <MolNotice tone="info" text={messages.move.readOnly} />;
    case "same":
      return <MolNotice tone="info" text={messages.move.same} />;
  }
}

function preview(
  state: Extract<MovePicker["target"], { kind: "chosen" }>["preview"],
  onConflict: MoveConflictChoice,
  props: ChangesProps,
  messages: Messages,
): ReactNode {
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.move.previewFailed} />;
    case "loaded":
      return (
        <>
          <OrgNameList
            title={messages.move.access}
            items={[
              ...state.loses.map((group) => ({
                name: messages.move.loses(group),
              })),
              ...state.gains.map((group) => ({
                name: messages.move.gains(group),
              })),
            ]}
            emptyText={messages.move.accessUnchanged}
          />
          {conflicts(state.conflicts, onConflict, props, messages)}
        </>
      );
  }
}

function conflicts(
  state: Extract<
    Extract<MovePicker["target"], { kind: "chosen" }>["preview"],
    { kind: "loaded" }
  >["conflicts"],
  onConflict: MoveConflictChoice,
  props: ChangesProps,
  messages: Messages,
): ReactNode {
  switch (state.kind) {
    case "none":
      return null;
    case "some":
      return (
        <>
          <OrgNameList
            title={messages.move.conflicts}
            items={state.names.map((name) => ({ name }))}
            emptyText={messages.move.noConflicts}
          />
          <MolRadioGroup
            label={messages.move.onConflict}
            options={[
              {
                value: CHOICES.keepBoth,
                label: messages.move.keepBoth,
                description: messages.move.keepBothHint,
              },
              {
                value: CHOICES.replace,
                label: messages.move.replace,
                description: messages.move.replaceHint,
              },
            ]}
            value={onConflict}
            onChange={(value) => props.onConflictChoice(conflictChoice(value))}
          />
        </>
      );
  }
}

function conflictChoice(value: string): MoveConflictChoice {
  switch (value) {
    case CHOICES.replace:
      return "replace";
  }
  return "keepBoth";
}

function deleteDialog(
  dialog: Extract<ChangesState["dialog"], { kind: "delete" }>,
  props: ChangesProps,
  messages: Messages,
): ReactElement {
  return (
    <AtomModal
      isOpen={true}
      title={deleteTitle(dialog.preview, messages)}
      description={messages.delete.description}
      presentation="alert"
      onClose={props.onClose}
      footer={
        <>
          <AtomButton
            label={messages.cancel}
            appearance="secondary"
            onPress={props.onClose}
            autoFocus={true}
          />
          <AtomButton
            label={messages.delete.submit}
            appearance="danger"
            state={dialog.submit}
            onPress={props.onSubmit}
          />
        </>
      }
    >
      {deletePreview(dialog.preview, messages)}
      {notice(dialog.problem, messages.delete.backup, messages)}
    </AtomModal>
  );
}

function deleteTitle(
  preview: Extract<ChangesState["dialog"], { kind: "delete" }>["preview"],
  messages: Messages,
): string {
  switch (preview.kind) {
    case "loading":
    case "failed":
      return messages.delete.title;
    case "loaded":
      return messages.delete.count(preview.files, preview.directories);
  }
}

function deletePreview(
  preview: Extract<ChangesState["dialog"], { kind: "delete" }>["preview"],
  messages: Messages,
): ReactNode {
  switch (preview.kind) {
    case "loading":
      return <AtomSkeleton shape="line" label={messages.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.delete.previewFailed} />;
    case "loaded":
      return null;
  }
}

function fieldError(
  problem: RenameFieldProblem,
  messages: Messages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "missing":
      return messages.rename.nameMissing;
    case "taken":
      return messages.rename.nameTaken;
    case "invalid":
      return messages.rename.invalidName;
  }
}

/** backup is the text of a refusal while a backup runs. */
function notice(
  problem: ChangeProblem,
  backup: string,
  messages: Messages,
): ReactNode {
  switch (problem) {
    case "none":
      return null;
    case "backup":
      return <MolNotice tone="danger" text={backup} />;
    case "gone":
      return <MolNotice tone="danger" text={messages.gone} />;
    case "notPermitted":
      return <MolNotice tone="danger" text={messages.notPermitted} />;
    case "intoOwnSubtree":
      return <MolNotice tone="danger" text={messages.move.intoOwnSubtree} />;
    case "maintenance":
      return <MolNotice tone="danger" text={messages.maintenance} />;
    case "nameTaken":
      return <MolNotice tone="danger" text={messages.move.nameTaken} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.failed} />;
  }
}
