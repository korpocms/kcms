import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomLink } from "../../../../design-system/atoms/link/atom-link.tsx";
import { AtomMenu } from "../../../../design-system/atoms/menu/atom-menu.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import {
  type DangerZoneRow,
  OrgDangerZone,
} from "../../../../design-system/organisms/danger-zone/org-danger-zone.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import type { PageHeaderAction } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import {
  OrgSortableList,
  type SortableListRow,
} from "../../../../design-system/organisms/sortable-list/org-sortable-list.tsx";
import { TemplateSettings } from "../../../../design-system/templates/settings/template-settings.tsx";
import { TemplateFeed } from "../../../../design-system/templates/feed/template-feed.tsx";
import { websiteMessages } from "../messages/website-messages";
import {
  type AddressActions,
  AddressSection,
  type AddressState,
} from "./address-section";
import { BlockPanel, type KnownBlock } from "./block-panel";
import type {
  EditorChange,
  EditorImage,
  FieldError,
  FieldResources,
} from "./editor-field";
import { ImagePicker, type ImagePickerProps } from "./image-picker";
import { type PageStatus, pageBadges } from "./page-badges";
import { titleErrorText } from "./pages-view";
import { SeoFields, type SeoForm, type SeoTextName } from "./seo-fields";

/** A block in the editor; one of an unknown type can only be removed. */
export type EditorBlock =
  | KnownBlock
  | {
      readonly kind: "unknown";
      readonly id: string;
      readonly position: number;
    };

/** Why the last action failed. */
export type EditorNotice =
  | "none"
  | "rejected"
  | "outdated"
  | "gone"
  | "homepage"
  | "save-failed"
  | "publication-failed"
  | "still-published"
  | "delete-failed";

/** The question that waits for an answer. */
export type EditorDialog =
  | "none"
  | "leave"
  | "discard"
  | "unpublish"
  | "delete";

/** What just succeeded; key names one occurrence. */
export type EditorToast =
  | { readonly kind: "none" }
  | {
      readonly kind:
        | "saved"
        | "published"
        | "unpublished"
        | "added"
        | "moved-page";
      readonly key: string;
    }
  | {
      readonly kind: "moved";
      readonly key: string;
      readonly position: number;
      readonly count: number;
    };

/** The page being edited. pageTitle and status are those saved last. */
export type EditorForm = {
  readonly pageTitle: string;
  /** The path of the page, such as /haus. */
  readonly address: string;
  readonly previewHref: string;
  readonly place: "homepage" | "page";
  readonly status: PageStatus;
  readonly title: string;
  readonly titleError: FieldError;
  readonly blocks: readonly EditorBlock[];
  /** The block whose fields are open in the panel. */
  readonly openBlock:
    | { readonly kind: "none" }
    | { readonly kind: "open"; readonly block: KnownBlock };
  /** The block that waits for a yes to its removal. */
  readonly removal:
    | { readonly kind: "none" }
    | { readonly kind: "asked"; readonly block: EditorBlock };
  readonly blockTypes: readonly {
    readonly type: string;
    readonly label: string;
  }[];
  readonly seo: SeoForm;
  readonly changes: "none" | "unsaved";
  readonly notice: EditorNotice;
  readonly saveState: ButtonState;
  /** Hidden for those who may not publish. */
  readonly publish: ButtonState | "hidden";
  readonly unpublish: "hidden" | "enabled" | "homepage";
  /** Whether the page can be deleted, or why not. */
  readonly remove: "enabled" | "published" | "homepage";
};

/** What the page editor shows. */
export type PageEditorState = {
  readonly content:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "missing" }
    | { readonly kind: "loaded"; readonly form: EditorForm };
  readonly address: AddressState;
  readonly dialog: EditorDialog;
  readonly dialogState: "enabled" | "pending";
  readonly toast: EditorToast;
};

type Messages = (typeof websiteMessages)["de-DE"];

type EditorActions = FieldResources &
  AddressActions & {
    onSeoTextChange: (name: SeoTextName, text: string) => void;
    onIndexingChange: (indexing: SeoForm["indexing"]) => void;
    onSocialImageChange: (image: EditorImage) => void;
    onTitleChange: (title: string) => void;
    onValueChange: (
      blockId: string,
      field: string,
      change: EditorChange,
    ) => void;
    onAddBlock: (type: string) => void;
    onMoveBlock: (id: string, toIndex: number) => void;
    onEditBlock: (id: string) => void;
    onCloseBlock: () => void;
    onAskRemoveBlock: (id: string) => void;
    onKeepBlock: () => void;
    onRemoveBlock: (id: string) => void;
    onSave: () => void;
    onPublish: () => void;
    onAsk: (dialog: "discard" | "unpublish" | "delete") => void;
    onDialogClose: () => void;
    onDialogConfirm: () => void;
    onBack: () => void;
  };

/**
 * The editor of a public page: its title and the list of its blocks, whose
 * fields open one block at a time in a panel beside the page, and saving, previewing, publishing, unpublishing, and deleting it. The
 * forms come from the fields the API declares for each block.
 */
export function PageEditorView(
  props: EditorActions & { state: PageEditorState; picker: ImagePickerProps },
): ReactElement {
  const messages = useMessages(websiteMessages);
  const { content } = props.state;
  const back = { label: messages.editor.back, onPress: props.onBack };
  switch (content.kind) {
    case "loading":
      return (
        <TemplateFeed
          header={{ title: messages.list.title, back }}
          content={
            <AtomText
              text={messages.editor.loading}
              font="body"
              color="muted"
            />
          }
        />
      );
    case "failed":
      return (
        <TemplateFeed
          header={{ title: messages.list.title, back }}
          content={<MolNotice tone="danger" text={messages.editor.failed} />}
        />
      );
    case "missing":
      return (
        <TemplateFeed
          header={{ title: messages.list.title, back }}
          content={
            <OrgEmptyState
              glyph={glyphs.document}
              title={messages.editor.missing}
              message={messages.editor.missingMessage}
            />
          }
        />
      );
    case "loaded": {
      const { form } = content;
      return (
        <TemplateSettings
          isHeaderSticky
          header={{
            title: form.pageTitle,
            description: form.address,
            badges: pageBadges(form.status, form.place, messages),
            back,
            controls: (
              <AtomLink
                label={messages.editor.preview}
                accessibleLabel={messages.editor.previewHint}
                href={form.previewHref}
                opensInNewTab
                appearance="button"
              />
            ),
            secondaryActions: [
              ...reloadAction(form.notice, props.onAsk, messages),
              ...publishAction(form.publish, props.onPublish, messages),
            ],
            primaryAction: {
              label: messages.editor.save,
              onPress: props.onSave,
              state: form.saveState,
            },
          }}
          notice={
            <>
              <EditorNoticeBox notice={form.notice} />
              <Unsaved changes={form.changes} />
            </>
          }
          sections={[
            {
              title: messages.sections.page,
              description: messages.sections.pageDescription,
              fields: (
                <>
                  <MolTextField
                    label={messages.editor.title}
                    value={form.title}
                    error={titleErrorText(form.titleError, messages)}
                    isRequired
                    onChange={props.onTitleChange}
                  />
                  <AddressSection {...props} state={props.state.address} />
                </>
              ),
            },
            {
              title: messages.editor.blocks,
              description: messages.sections.blocksDescription,
              fields: <Blocks {...props} form={form} />,
            },
            {
              title: messages.sections.seo,
              description: messages.sections.seoDescription,
              fields: (
                <SeoFields
                  form={form.seo}
                  onTextChange={props.onSeoTextChange}
                  onIndexingChange={props.onIndexingChange}
                  onPickImage={props.onPickImage}
                  onImageChange={props.onSocialImageChange}
                />
              ),
            },
          ]}
          end={
            <>
              <OrgDangerZone
                title={messages.danger.title}
                rows={dangerRows(form, props.onAsk, messages)}
              />
              <OpenBlock {...props} form={form} />
              <RemoveBlockDialog {...props} form={form} />
              <Dialog
                {...props}
                dialog={props.state.dialog}
                confirmState={props.state.dialogState}
                title={form.pageTitle}
              />
              <ImagePicker {...props.picker} />
              <AtomToast state={toastState(props.state.toast, messages)} />
            </>
          }
        />
      );
    }
  }
}

/** After a refused save, the header offers what someone else saved. */
function reloadAction(
  notice: EditorNotice,
  onAsk: EditorActions["onAsk"],
  messages: Messages,
): readonly PageHeaderAction[] {
  switch (notice) {
    case "outdated":
      return [
        {
          label: messages.notices.loadCurrent,
          onPress: () => onAsk("discard"),
        },
      ];
    case "none":
    case "rejected":
    case "gone":
    case "homepage":
    case "save-failed":
    case "publication-failed":
    case "still-published":
    case "delete-failed":
      return [];
  }
}

function publishAction(
  state: EditorForm["publish"],
  onPress: () => void,
  messages: Messages,
): readonly PageHeaderAction[] {
  switch (state) {
    case "hidden":
      return [];
    case "enabled":
    case "disabled":
    case "pending":
      return [{ label: messages.editor.publish, onPress, state }];
  }
}

function Unsaved(props: {
  changes: EditorForm["changes"];
}): ReactElement | null {
  const messages = useMessages(websiteMessages);
  switch (props.changes) {
    case "none":
      return null;
    case "unsaved":
      return (
        <AtomText text={messages.editor.unsaved} font="body" color="muted" />
      );
  }
}

function EditorNoticeBox(props: { notice: EditorNotice }): ReactElement | null {
  const { notices } = useMessages(websiteMessages);
  const danger = (text: string) => <MolNotice tone="danger" text={text} />;
  switch (props.notice) {
    case "none":
      return null;
    case "rejected":
      return danger(notices.rejected);
    case "outdated":
      return danger(notices.outdated);
    case "gone":
      return danger(notices.gone);
    case "homepage":
      return danger(notices.homepage);
    case "save-failed":
      return danger(notices.saveFailed);
    case "publication-failed":
      return danger(notices.publicationFailed);
    case "still-published":
      return danger(notices.stillPublished);
    case "delete-failed":
      return danger(notices.deleteFailed);
  }
}

function Blocks(props: EditorActions & { form: EditorForm }): ReactElement {
  const messages = useMessages(websiteMessages);
  return (
    <>
      <BlockList {...props} />
      <AtomMenu
        label={messages.editor.addBlock}
        appearance="button"
        groups={[
          props.form.blockTypes.map(({ type, label }) => ({
            id: type,
            label,
            onAction: () => props.onAddBlock(type),
          })),
        ]}
      />
    </>
  );
}

function BlockList(props: EditorActions & { form: EditorForm }): ReactElement {
  const messages = useMessages(websiteMessages);
  return (
    <OrgSortableList
      label={messages.editor.blocks}
      emptyText={messages.editor.noBlocks}
      selectedId={openBlockId(props.form.openBlock)}
      editLabel={messages.editor.editBlock}
      moveUpLabel={messages.editor.moveBlockUp}
      moveDownLabel={messages.editor.moveBlockDown}
      removeLabel={messages.editor.removeBlock}
      rows={props.form.blocks.map((block) => blockRow(block, messages))}
      onEdit={props.onEditBlock}
      onMove={props.onMoveBlock}
      onRemove={props.onAskRemoveBlock}
    />
  );
}

function openBlockId(open: EditorForm["openBlock"]): string | null {
  switch (open.kind) {
    case "none":
      return null;
    case "open":
      return open.block.id;
  }
}

function blockRow(block: EditorBlock, messages: Messages): SortableListRow {
  const title = blockTitle(block, messages);
  const row = {
    id: block.id,
    label: title,
    actionsLabel: messages.editor.blockActions(title),
  };
  switch (block.kind) {
    case "known":
      return {
        ...row,
        detail: block.summary,
        badge: flawBadge(block.check, messages),
        isEditable: true,
      };
    case "unknown":
      return {
        ...row,
        detail: messages.editor.unknownBlockMessage,
        badge: flawBadge("flawed", messages),
        isEditable: false,
      };
  }
}

function flawBadge(
  check: KnownBlock["check"],
  messages: Messages,
): SortableListRow["badge"] {
  switch (check) {
    case "fine":
      return undefined;
    case "flawed":
      return { label: messages.editor.blockFlawed, tone: "danger" };
  }
}

/** The type of a block after its position, such as "2. Galerie". */
function blockTitle(block: EditorBlock, messages: Messages): string {
  switch (block.kind) {
    case "known":
      return messages.editor.block(block.label, block.position);
    case "unknown":
      return messages.editor.block(
        messages.editor.unknownBlock,
        block.position,
      );
  }
}

function OpenBlock(
  props: EditorActions & { form: EditorForm },
): ReactElement | null {
  const messages = useMessages(websiteMessages);
  const { openBlock } = props.form;
  switch (openBlock.kind) {
    case "none":
      return null;
    case "open":
      return (
        <BlockPanel
          {...props}
          block={openBlock.block}
          title={blockTitle(openBlock.block, messages)}
          onClose={props.onCloseBlock}
        />
      );
  }
}

function RemoveBlockDialog(
  props: EditorActions & { form: EditorForm },
): ReactElement | null {
  const messages = useMessages(websiteMessages);
  const { removal } = props.form;
  switch (removal.kind) {
    case "none":
      return null;
    case "asked":
      return (
        <OrgConfirmDialog
          isOpen
          title={messages.dialogs.removeBlockTitle}
          description={messages.dialogs.removeBlockDescription(
            blockTitle(removal.block, messages),
          )}
          confirmLabel={messages.editor.removeBlock}
          cancelLabel={messages.dialogs.cancel}
          onConfirm={() => props.onRemoveBlock(removal.block.id)}
          onClose={props.onKeepBlock}
        />
      );
  }
}

function dangerRows(
  form: EditorForm,
  onAsk: EditorActions["onAsk"],
  messages: Messages,
): readonly DangerZoneRow[] {
  const { danger } = messages;
  const unpublish = (
    state: Pick<DangerZoneRow["action"], "state" | "disabledReason">,
  ): DangerZoneRow => ({
    title: danger.unpublish,
    description: danger.unpublishDescription,
    action: {
      label: danger.unpublishAction,
      onPress: () => onAsk("unpublish"),
      ...state,
    },
  });
  const remove = (
    state: Pick<DangerZoneRow["action"], "state" | "disabledReason">,
  ): DangerZoneRow => ({
    title: danger.delete,
    description: danger.deleteDescription,
    action: {
      label: danger.deleteAction,
      onPress: () => onAsk("delete"),
      ...state,
    },
  });
  const homepage = {
    state: "disabled",
    disabledReason: danger.homepageReason,
  } as const;
  const unpublishRows = ((): readonly DangerZoneRow[] => {
    switch (form.unpublish) {
      case "hidden":
        return [];
      case "enabled":
        return [unpublish({})];
      case "homepage":
        return [unpublish(homepage)];
    }
  })();
  switch (form.remove) {
    case "enabled":
      return [...unpublishRows, remove({})];
    case "published":
      return [
        ...unpublishRows,
        remove({ state: "disabled", disabledReason: danger.publishedReason }),
      ];
    case "homepage":
      return [...unpublishRows, remove(homepage)];
  }
}

function Dialog(props: {
  dialog: EditorDialog;
  confirmState: ButtonState;
  title: string;
  onDialogClose: () => void;
  onDialogConfirm: () => void;
}): ReactElement | null {
  const { dialogs, danger } = useMessages(websiteMessages);
  const ask = (
    title: string,
    description: string,
    confirmLabel: string,
    cancelLabel: string = dialogs.cancel,
  ) => (
    <OrgConfirmDialog
      isOpen
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      cancelLabel={cancelLabel}
      confirmState={props.confirmState}
      onConfirm={props.onDialogConfirm}
      onClose={props.onDialogClose}
    />
  );
  switch (props.dialog) {
    case "none":
      return null;
    case "leave":
      return ask(
        dialogs.leaveTitle,
        dialogs.leaveDescription,
        dialogs.leave,
        dialogs.stay,
      );
    case "discard":
      return ask(
        dialogs.discardTitle,
        dialogs.discardDescription,
        dialogs.discard,
      );
    case "unpublish":
      return ask(
        dialogs.unpublishTitle,
        dialogs.unpublishDescription(props.title),
        danger.unpublishAction,
      );
    case "delete":
      return ask(
        dialogs.deleteTitle,
        dialogs.deleteDescription(props.title),
        danger.deleteAction,
      );
  }
}

function toastState(toast: EditorToast, messages: Messages): ToastState {
  switch (toast.kind) {
    case "none":
      return { status: "none" };
    case "saved":
    case "published":
    case "unpublished":
    case "added":
    case "moved-page":
      return {
        status: "shown",
        key: toast.key,
        message: messages.toasts[toast.kind],
      };
    case "moved":
      return {
        status: "shown",
        key: toast.key,
        message: messages.toasts.moved(toast.position, toast.count),
      };
  }
}
