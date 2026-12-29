import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomUploadButton } from "../../../../design-system/atoms/upload-button/atom-upload-button.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgImageGrid } from "../../../../design-system/organisms/image-grid/org-image-grid.tsx";
import { websiteMessages } from "../messages/website-messages";

/** Why an upload or a deletion failed. */
export type ImagePickerNotice =
  | "none"
  | "unreadable"
  | "tooLarge"
  | "unavailable"
  | "uploadFailed"
  | "inUse"
  | "deleteFailed";

/** The image to choose; only one that no page shows can be deleted. */
type Selection =
  | { readonly kind: "none" }
  | {
      readonly kind: "used" | "unused";
      readonly id: string;
      readonly name: string;
      /** The titles of the pages that show it. */
      readonly usedBy: readonly string[];
    };

type PickerImages =
  | { readonly kind: "loading" | "failed" }
  | {
      readonly kind: "loaded";
      readonly images: readonly {
        readonly id: string;
        readonly name: string;
        readonly src: string;
      }[];
    };

export type ImagePickerState =
  | { readonly kind: "closed" }
  | {
      readonly kind: "open";
      readonly images: PickerImages;
      readonly selection: Selection;
      readonly notice: ImagePickerNotice;
      readonly uploadState: "enabled" | "pending";
      readonly question: "none" | "delete";
      readonly deleteState: ButtonState;
    };

export type ImagePickerProps = {
  readonly state: ImagePickerState;
  /** Gets the IDs with and without the one selected before. */
  readonly onSelect: (ids: readonly string[]) => void;
  readonly onUpload: (files: readonly File[]) => void;
  readonly onChoose: () => void;
  readonly onClose: () => void;
  readonly onAskDelete: () => void;
  readonly onDeleteClose: () => void;
  readonly onDeleteConfirm: () => void;
};

/** The grid has one group without a title. */
const WHOLE_GRID = "all";

type Messages = (typeof websiteMessages)["de-DE"];

/**
 * The dialog that every image field opens: choose an image of the
 * website, upload another one, or delete one that no page shows.
 */
export function ImagePicker(props: ImagePickerProps): ReactElement | null {
  const messages = useMessages(websiteMessages);
  const { state } = props;
  switch (state.kind) {
    case "closed":
      return null;
    case "open":
      return (
        <>
          <OrgEditDialog
            isOpen
            title={messages.picker.title}
            description={messages.picker.description}
            presentation="dialog"
            notice={<Notice notice={state.notice} />}
            fields={
              <>
                <Upload state={state.uploadState} onUpload={props.onUpload} />
                <Images
                  images={state.images}
                  selection={state.selection}
                  onSelect={props.onSelect}
                />
                <SelectionText selection={state.selection} />
              </>
            }
            submitLabel={messages.picker.choose}
            cancelLabel={messages.dialogs.cancel}
            submitState={chooseState(state.selection)}
            {...deletion(state.selection, props.onAskDelete, messages)}
            dropTarget={{
              label: messages.picker.drop,
              onDrop: props.onUpload,
            }}
            onSubmit={props.onChoose}
            onClose={props.onClose}
          />
          <DeleteQuestion {...props} state={state} />
        </>
      );
  }
}

function Upload(props: {
  state: "enabled" | "pending";
  onUpload: (files: readonly File[]) => void;
}): ReactElement {
  const messages = useMessages(websiteMessages);
  switch (props.state) {
    case "enabled":
      return (
        <AtomUploadButton
          label={messages.picker.upload}
          accept="images"
          onSelect={props.onUpload}
        />
      );
    case "pending":
      return (
        <AtomUploadButton
          label={messages.picker.uploading}
          accept="images"
          state="disabled"
          onSelect={props.onUpload}
        />
      );
  }
}

function Images(props: {
  images: PickerImages;
  selection: Selection;
  onSelect: (ids: readonly string[]) => void;
}): ReactElement {
  const messages = useMessages(websiteMessages);
  const { images } = props;
  const grid = {
    label: messages.picker.images,
    emptyText: messages.picker.empty,
    onOpen: (id: string) => props.onSelect([id]),
  };
  switch (images.kind) {
    case "loading":
      return (
        <OrgImageGrid
          {...grid}
          groups={[]}
          loadingLabel={messages.picker.loading}
        />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.picker.failed} />;
    case "loaded":
      return (
        <OrgImageGrid
          {...grid}
          keyboardHint={messages.picker.keyboardHint}
          selection={{
            selectedIds: selectedIds(props.selection),
            onChange: props.onSelect,
          }}
          groups={[
            {
              id: WHOLE_GRID,
              images: images.images.map(({ id, name, src }) => ({
                id,
                src,
                openLabel: name,
                selectLabel: name,
              })),
            },
          ]}
        />
      );
  }
}

function selectedIds(selection: Selection): readonly string[] {
  switch (selection.kind) {
    case "none":
      return [];
    case "used":
    case "unused":
      return [selection.id];
  }
}

function chooseState(selection: Selection): ButtonState {
  switch (selection.kind) {
    case "none":
      return "disabled";
    case "used":
    case "unused":
      return "enabled";
  }
}

function deletion(
  selection: Selection,
  onPress: () => void,
  messages: Messages,
): { deleteAction?: { label: string; onPress: () => void } } {
  switch (selection.kind) {
    case "none":
    case "used":
      return {};
    case "unused":
      return { deleteAction: { label: messages.picker.delete, onPress } };
  }
}

function SelectionText(props: { selection: Selection }): ReactElement | null {
  const messages = useMessages(websiteMessages);
  const { selection } = props;
  switch (selection.kind) {
    case "none":
      return null;
    case "used":
      return (
        <AtomText
          text={messages.picker.used(selection.name, selection.usedBy)}
          font="body-small"
          color="muted"
        />
      );
    case "unused":
      return (
        <AtomText
          text={messages.picker.unused(selection.name)}
          font="body-small"
          color="muted"
        />
      );
  }
}

function DeleteQuestion(
  props: ImagePickerProps & {
    state: Extract<ImagePickerState, { kind: "open" }>;
  },
): ReactElement | null {
  const messages = useMessages(websiteMessages);
  switch (props.state.question) {
    case "none":
      return null;
    case "delete":
      return (
        <OrgConfirmDialog
          isOpen
          title={messages.picker.deleteTitle}
          description={messages.picker.deleteDescription}
          confirmLabel={messages.picker.delete}
          cancelLabel={messages.dialogs.cancel}
          confirmState={props.state.deleteState}
          onConfirm={props.onDeleteConfirm}
          onClose={props.onDeleteClose}
        />
      );
  }
}

function Notice(props: { notice: ImagePickerNotice }): ReactElement | null {
  const { picker } = useMessages(websiteMessages);
  switch (props.notice) {
    case "none":
      return null;
    case "unreadable":
    case "tooLarge":
    case "unavailable":
    case "uploadFailed":
    case "inUse":
    case "deleteFailed":
      return <MolNotice tone="danger" text={picker.notices[props.notice]} />;
  }
}
