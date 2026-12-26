import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import { AtomLink } from "../../../../design-system/atoms/link/atom-link.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import {
  MolUploadArea,
  type UploadAreaUpload,
} from "../../../../design-system/molecules/upload-area/mol-upload-area.tsx";
import { OrgActionBar } from "../../../../design-system/organisms/action-bar/org-action-bar.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import type { FilterMenuSection } from "../../../../design-system/organisms/filter-menu/org-filter-menu.tsx";
import {
  type ImageGridBadge,
  type ImageGridGroup,
  type ImageGridImage,
  OrgImageGrid,
} from "../../../../design-system/organisms/image-grid/org-image-grid.tsx";
import {
  type ImageViewerDetails,
  OrgImageViewer,
} from "../../../../design-system/organisms/image-viewer/org-image-viewer.tsx";
import { OrgListToolbar } from "../../../../design-system/organisms/list-toolbar/org-list-toolbar.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { photosMessages } from "../messages/photos-messages";
import { type UploadPanelProps, UploadPanelView } from "./upload-panel-view";

/** The Sichtbarkeit of a photo. */
export type Visibility = "internal" | "public";

/**
 * How the album groups its photos: by Sichtbarkeit, the default, by who
 * uploaded them, or not.
 */
export type Grouping = "visibility" | "uploader" | "none";

/**
 * Who uploaded a photo: the user, someone by name, or someone whose name
 * is not known.
 */
export type Uploader =
  | { readonly kind: "me" }
  | { readonly kind: "person"; readonly name: string }
  | { readonly kind: "unknown" };

/**
 * A photo of the album with the addresses of its thumbnail, its large
 * file, and its download. Times are RFC 3339.
 */
export type PhotoRow = {
  readonly id: string;
  readonly name: string;
  readonly visibility: Visibility;
  readonly takenAt:
    | { readonly kind: "unknown" }
    | { readonly kind: "known"; readonly at: string };
  readonly uploadedAt: string;
  readonly uploadedBy: string;
  readonly uploader: Uploader;
  readonly thumbUrl: string;
  readonly largeUrl: string;
  readonly downloadUrl: string;
};

/**
 * The photos under one heading: those of one Sichtbarkeit or of one
 * uploader, or all of them when the album is not grouped.
 */
export type PhotoGroup = {
  readonly id: string;
  readonly heading:
    | { readonly kind: "visibility"; readonly visibility: Visibility }
    | { readonly kind: "uploader"; readonly uploader: Uploader }
    | { readonly kind: "none" };
  readonly photos: readonly PhotoRow[];
};

/**
 * Why an upload failed, as the browser or the server said.
 */
export type UploadProblem =
  | "unreadable"
  | "unsupported"
  | "tooLarge"
  | "unavailable"
  | "unknownEvent"
  | "failed";

/** A photo on its way into the album. */
export type UploadRow = {
  readonly id: string;
  readonly name: string;
  readonly status:
    | { readonly kind: "waiting" }
    | { readonly kind: "sending"; readonly fraction: number }
    | { readonly kind: "done" }
    | { readonly kind: "failed"; readonly problem: UploadProblem };
};

/**
 * What an album shows: the album, or that it is loading, failed, or
 * missing; the filter; the selection with what it allows; the uploads;
 * the photo looked at large; the question before deleting; and the toast
 * of the last change.
 */
export type AlbumState = {
  readonly album:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "missing" }
    | {
        readonly kind: "loaded";
        readonly title: string;
        readonly firstDay: string;
        readonly photoCount: number;
        /** How many photos the filter lets through. */
        readonly shownCount: number;
        readonly groups: readonly PhotoGroup[];
        readonly canUpload: boolean;
      };
  readonly filter: {
    readonly visibility: readonly Visibility[];
    /** Everyone who uploaded a photo of the album, the user first. */
    readonly uploaders: readonly {
      readonly id: string;
      readonly uploader: Uploader;
    }[];
    readonly selectedUploaders: readonly string[];
    readonly grouping: Grouping;
  };
  /**
   * The selection mode, which "Auswählen" turns on and "Fertig" off, with
   * the selected photos and what they allow.
   */
  readonly selection: {
    readonly isActive: boolean;
    readonly ids: readonly string[];
    readonly canMakePublic: boolean;
    readonly canMakeInternal: boolean;
    /**
     * Deleting: hidden for those who may delete no photo, blocked while
     * the selection holds photos of others the user may not delete.
     */
    readonly delete:
      | { readonly kind: "hidden" }
      | { readonly kind: "available" }
      | { readonly kind: "othersSelected"; readonly count: number };
    readonly busy: boolean;
    /** Whether some photo that may be selected is not yet. */
    readonly canSelectAll: boolean;
    readonly download:
      | { readonly kind: "available"; readonly href: string }
      | { readonly kind: "tooMany"; readonly max: number };
  };
  readonly uploads: readonly UploadRow[];
  readonly viewer:
    | { readonly kind: "closed" }
    | {
        readonly kind: "open";
        readonly photo: PhotoRow;
        readonly position: number;
        readonly total: number;
      };
  readonly dialog:
    | { readonly kind: "none" }
    | {
        readonly kind: "confirmDelete";
        readonly count: number;
        readonly state: ButtonState;
      };
  readonly notice: "none" | "unknownPhoto" | "failed";
  readonly toast:
    | { readonly kind: "none" }
    | {
        readonly kind: "deleted" | "madePublic" | "madeInternal";
        readonly count: number;
        readonly key: number;
      };
};

type Messages = (typeof photosMessages)["de-DE"];

type Props = {
  state: AlbumState;
  albumsHref: string;
  onVisibilityFilter: (ids: readonly string[]) => void;
  onUploaderFilter: (ids: readonly string[]) => void;
  onGrouping: (grouping: Grouping) => void;
  onFilterReset: () => void;
  onStartSelecting: () => void;
  onStopSelecting: () => void;
  onSelectionChange: (ids: readonly string[]) => void;
  onSelectAll: () => void;
  onMakePublic: () => void;
  onMakeInternal: () => void;
  onDelete: () => void;
  onConfirmDelete: () => void;
  onCloseDialog: () => void;
  onAddFiles: (files: readonly File[]) => void;
  onUploadPanel: () => void;
  uploadPanel: UploadPanelProps;
  onOpen: (photoId: string) => void;
  onPrevious: () => void;
  onNext: () => void;
  onCloseViewer: () => void;
};

/**
 * The album of an event: its photos in a grid, grouped by Sichtbarkeit by
 * default, with the public ones and the user's own marked. A bar above
 * the photos, which stays in view while they scroll, says how many the
 * filter shows and holds the filter, with the filters that apply as
 * tags. The header offers "Auswählen" for a selection mode
 * with checkboxes and a floating bar of what the selected photos allow,
 * and "Hochladen" for those who may upload, who may also
 * drop photos anywhere on the album. Each photo opens large on its own.
 */
export function AlbumView(props: Props): ReactElement {
  const messages = useMessages(photosMessages);
  const format = useFormat();
  return (
    <TemplateCollection
      header={header(props, messages, format)}
      listToolbar={listToolbar(props, messages)}
      actionBar={actionBar(props, messages)}
      content={content(props, messages)}
      overlays={
        <>
          {viewer(props, messages, format)}
          {confirm(props, messages)}
          <UploadPanelView {...props.uploadPanel} />
          <AtomToast state={toastState(props.state.toast, messages)} />
        </>
      }
    />
  );
}

function header(props: Props, messages: Messages, format: Format): ReactNode {
  const album = props.state.album;
  const breadcrumbs = {
    label: messages.album.breadcrumbs,
    items: [{ label: messages.title, href: props.albumsHref }],
  };
  switch (album.kind) {
    case "loading":
    case "failed":
    case "missing":
      return <OrgPageHeader title={messages.title} breadcrumbs={breadcrumbs} />;
    case "loaded":
      return (
        <OrgPageHeader
          title={album.title}
          description={messages.album.description(
            format.date(dayOf(album.firstDay), "long"),
            messages.albums.count(album.photoCount),
          )}
          breadcrumbs={breadcrumbs}
          controls={
            <>
              {selectionToggle(album.photoCount > 0, props, messages)}
              {uploadButton(album.canUpload, props, messages)}
            </>
          }
        />
      );
  }
}

// An album without photos has nothing to filter.
function listToolbar(props: Props, messages: Messages): ReactNode {
  const album = props.state.album;
  switch (album.kind) {
    case "loading":
    case "failed":
    case "missing":
      return undefined;
    case "loaded":
      switch (album.photoCount === 0) {
        case true:
          return undefined;
        case false:
          return (
            <OrgListToolbar
              result={{
                text: summary(album.shownCount, album.photoCount, messages),
                isEmpty: album.shownCount === 0,
              }}
              filter={{
                label: messages.search.filter.label,
                selectAll: messages.search.filter.selectAll,
                only: messages.search.filter.only,
                sections: filterSections(props, messages),
                reset: {
                  label: messages.search.reset,
                  onReset: props.onFilterReset,
                },
                tagLabels: {
                  edit: messages.search.filter.tagLabels.edit,
                  remove: messages.search.filter.tagLabels.remove,
                },
              }}
            />
          );
      }
  }
}

function summary(shown: number, total: number, messages: Messages): string {
  switch (shown === total) {
    case true:
      return messages.albums.count(total);
    case false:
      return messages.album.shownOf(shown, total);
  }
}

function uploadButton(
  canUpload: boolean,
  props: Props,
  messages: Messages,
): ReactNode {
  switch (canUpload) {
    case false:
      return null;
    case true:
      return (
        <AtomButton
          label={messages.uploads.button}
          appearance="primary"
          onPress={props.onUploadPanel}
        />
      );
  }
}

function filterSections(
  props: Props,
  messages: Messages,
): readonly FilterMenuSection[] {
  const filter = props.state.filter;
  return [
    {
      kind: "multi",
      id: "visibility",
      title: messages.filter.visibility,
      selectedIds: filter.visibility,
      defaultIds: ["internal", "public"],
      options: [
        { id: "internal", label: messages.album.internal },
        { id: "public", label: messages.album.public },
      ],
      onChange: props.onVisibilityFilter,
    },
    ...uploaderFilter(props, messages),
    {
      kind: "single",
      id: "grouping",
      title: messages.filter.grouping,
      selectedId: filter.grouping,
      options: [
        {
          id: "visibility",
          label: messages.filter.byVisibility,
          onSelect: () => props.onGrouping("visibility"),
        },
        ...uploaderGrouping(props, messages),
        {
          id: "none",
          label: messages.filter.ungrouped,
          onSelect: () => props.onGrouping("none"),
        },
      ],
    },
  ];
}

/** Who uploaded, as a filter, once more than one person uploaded. */
function uploaderFilter(
  props: Props,
  messages: Messages,
): readonly FilterMenuSection[] {
  const filter = props.state.filter;
  switch (filter.uploaders.length > 1) {
    case false:
      return [];
    case true:
      return [
        {
          kind: "multi",
          id: "uploader",
          title: messages.filter.uploader,
          selectedIds: filter.selectedUploaders,
          defaultIds: filter.uploaders.map((option) => option.id),
          options: filter.uploaders.map((option) => ({
            id: option.id,
            label: uploaderName(option.uploader, messages),
          })),
          onChange: props.onUploaderFilter,
        },
      ];
  }
}

/** Grouping by person, once more than one person uploaded. */
function uploaderGrouping(
  props: Props,
  messages: Messages,
): readonly { id: string; label: string; onSelect: () => void }[] {
  switch (props.state.filter.uploaders.length > 1) {
    case false:
      return [];
    case true:
      return [
        {
          id: "uploader",
          label: messages.filter.byUploader,
          onSelect: () => props.onGrouping("uploader"),
        },
      ];
  }
}

function selectionToggle(
  hasPhotos: boolean,
  props: Props,
  messages: Messages,
): ReactNode {
  switch (props.state.selection.isActive) {
    case false:
      return startSelecting(hasPhotos, props, messages);
    case true:
      return (
        <>
          {selectAll(props, messages)}
          <AtomButton
            label={messages.selection.done}
            appearance="secondary"
            onPress={props.onStopSelecting}
          />
        </>
      );
  }
}

/** While selecting, what can be done with the selected photos. */
function actionBar(props: Props, messages: Messages): ReactNode {
  switch (props.state.selection.isActive) {
    case false:
      return undefined;
    case true:
      return (
        <OrgActionBar label={messages.selection.label}>
          {selectedActions(props, messages)}
        </OrgActionBar>
      );
  }
}

function startSelecting(
  hasPhotos: boolean,
  props: Props,
  messages: Messages,
): ReactNode {
  // Disabled rather than hidden, so an empty album shows where selecting
  // starts.
  return (
    <AtomButton
      label={messages.selection.start}
      appearance="secondary"
      state={enabledIf(hasPhotos)}
      onPress={props.onStartSelecting}
    />
  );
}

function selectedActions(props: Props, messages: Messages): ReactNode {
  const selection = props.state.selection;
  switch (selection.ids.length > 0) {
    case false:
      return (
        <AtomText text={messages.selection.none} font="body" color="muted" />
      );
    case true:
      return (
        <>
          <AtomText
            text={messages.selection.count(selection.ids.length)}
            font="label"
          />
          {download(selection.download, messages)}
          {visibilityActions(props, messages)}
          {deleteAction(props, messages)}
        </>
      );
  }
}

function visibilityActions(props: Props, messages: Messages): ReactNode {
  const selection = props.state.selection;
  return (
    <>
      {visibilityAction(
        selection.canMakePublic,
        messages.selection.makePublic,
        selection.busy,
        props.onMakePublic,
      )}
      {visibilityAction(
        selection.canMakeInternal,
        messages.selection.makeInternal,
        selection.busy,
        props.onMakeInternal,
      )}
    </>
  );
}

function visibilityAction(
  isOffered: boolean,
  label: string,
  busy: boolean,
  onPress: () => void,
): ReactNode {
  switch (isOffered) {
    case false:
      return null;
    case true:
      return (
        <AtomButton
          label={label}
          appearance="secondary"
          state={busyState(busy)}
          onPress={onPress}
        />
      );
  }
}

function deleteAction(props: Props, messages: Messages): ReactNode {
  const selection = props.state.selection;
  const state = selection.delete;
  switch (state.kind) {
    case "hidden":
      return null;
    case "available":
      return (
        <AtomButton
          label={messages.selection.delete}
          appearance="danger"
          state={busyState(selection.busy)}
          onPress={props.onDelete}
        />
      );
    case "othersSelected":
      return (
        <>
          <AtomButton
            label={messages.selection.delete}
            appearance="danger"
            state="disabled"
            onPress={props.onDelete}
          />
          <AtomText
            text={messages.selection.deleteOthers(state.count)}
            font="body-small"
            color="muted"
          />
        </>
      );
  }
}

function selectAll(props: Props, messages: Messages): ReactNode {
  switch (props.state.selection.canSelectAll) {
    case false:
      return null;
    case true:
      return (
        <AtomButton
          label={messages.selection.selectAll}
          appearance="secondary"
          onPress={props.onSelectAll}
        />
      );
  }
}

function download(
  state: AlbumState["selection"]["download"],
  messages: Messages,
): ReactNode {
  switch (state.kind) {
    case "available":
      return (
        <AtomLink
          label={messages.selection.download}
          href={state.href}
          glyph={glyphs.download}
          appearance="button"
        />
      );
    case "tooMany":
      return (
        <AtomText
          text={messages.selection.tooMany(state.max)}
          font="body-small"
          color="muted"
        />
      );
  }
}

function busyState(busy: boolean): ButtonState {
  switch (busy) {
    case true:
      return "disabled";
    case false:
      return "enabled";
  }
}

function content(props: Props, messages: Messages): ReactNode {
  const album = props.state.album;
  switch (album.kind) {
    case "loading":
      return (
        <OrgImageGrid
          label={messages.album.photos}
          groups={[]}
          emptyText={messages.loading}
          onOpen={props.onOpen}
          loadingLabel={messages.loading}
        />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.loadFailed} />;
    case "missing":
      return <MolNotice tone="info" text={messages.album.missing} />;
    case "loaded":
      return (
        <>
          {notice(props.state.notice, messages)}
          {uploadArea(
            album.canUpload,
            props,
            messages,
            grid(album, props, messages),
          )}
        </>
      );
  }
}

function notice(state: AlbumState["notice"], messages: Messages): ReactNode {
  switch (state) {
    case "none":
      return null;
    case "unknownPhoto":
      return <MolNotice tone="info" text={messages.changed.unknownPhoto} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.changed.failed} />;
  }
}

function uploadArea(
  canUpload: boolean,
  props: Props,
  messages: Messages,
  children: ReactNode,
): ReactNode {
  switch (canUpload) {
    case false:
      return children;
    case true:
      return (
        <MolUploadArea
          uploadLabel={messages.uploads.button}
          prompt={messages.uploads.prompt}
          dropPrompt={messages.uploads.dropPrompt}
          hint={messages.uploads.hint}
          disabledHint={messages.uploads.disabledHint}
          uploadsLabel={messages.uploads.list}
          state="enabled"
          accept="images"
          isButtonElsewhere
          onAdd={props.onAddFiles}
          uploads={props.state.uploads.map((upload) =>
            uploadEntry(upload, messages),
          )}
        >
          {children}
        </MolUploadArea>
      );
  }
}

function uploadEntry(upload: UploadRow, messages: Messages): UploadAreaUpload {
  const status = upload.status;
  switch (status.kind) {
    case "waiting":
      return {
        id: upload.id,
        name: upload.name,
        status: { kind: "sending", fraction: 0 },
      };
    case "sending":
      return {
        id: upload.id,
        name: upload.name,
        status: { kind: "sending", fraction: status.fraction },
      };
    case "done":
      return {
        id: upload.id,
        name: upload.name,
        status: { kind: "done", text: messages.uploads.done },
      };
    case "failed":
      return {
        id: upload.id,
        name: upload.name,
        status: { kind: "failed", text: messages.uploads[status.problem] },
      };
  }
}

function grid(
  album: Extract<AlbumState["album"], { kind: "loaded" }>,
  props: Props,
  messages: Messages,
): ReactNode {
  return (
    <OrgImageGrid
      label={messages.album.photos}
      groups={album.groups.map((group) => imageGroup(group, messages))}
      emptyText={emptyText(album, messages)}
      onOpen={props.onOpen}
      selection={selection(props)}
      keyboardHint={keyboardHint(props.state.selection.isActive, messages)}
    />
  );
}

function emptyText(
  album: Extract<AlbumState["album"], { kind: "loaded" }>,
  messages: Messages,
): string {
  switch (album.photoCount === 0) {
    case true:
      return emptyAlbumText(album.canUpload, messages);
    case false:
      return messages.album.noMatch;
  }
}

function emptyAlbumText(canUpload: boolean, messages: Messages): string {
  switch (canUpload) {
    case true:
      return messages.album.empty;
    case false:
      return messages.album.emptyReadOnly;
  }
}

function keyboardHint(isSelecting: boolean, messages: Messages): string {
  switch (isSelecting) {
    case false:
      return messages.album.keyboardHint;
    case true:
      return messages.album.selectKeyboardHint;
  }
}

function selection(props: Props):
  | {
      readonly selectedIds: readonly string[];
      readonly onChange: (ids: readonly string[]) => void;
    }
  | undefined {
  switch (props.state.selection.isActive) {
    case false:
      return undefined;
    case true:
      return {
        selectedIds: props.state.selection.ids,
        onChange: props.onSelectionChange,
      };
  }
}

function imageGroup(group: PhotoGroup, messages: Messages): ImageGridGroup {
  return {
    id: group.id,
    title: groupTitle(group.heading, messages),
    images: group.photos.map((photo) => image(photo, messages)),
  };
}

function groupTitle(
  heading: PhotoGroup["heading"],
  messages: Messages,
): string | undefined {
  switch (heading.kind) {
    case "visibility":
      return visibilityTitle(heading.visibility, messages);
    case "uploader":
      return uploaderName(heading.uploader, messages);
    case "none":
      return undefined;
  }
}

function visibilityTitle(visibility: Visibility, messages: Messages): string {
  switch (visibility) {
    case "internal":
      return messages.album.internal;
    case "public":
      return messages.album.public;
  }
}

function uploaderName(uploader: Uploader, messages: Messages): string {
  switch (uploader.kind) {
    case "me":
      return messages.album.mine;
    case "person":
      return uploader.name;
    case "unknown":
      return messages.album.unknownUploader;
  }
}

function image(photo: PhotoRow, messages: Messages): ImageGridImage {
  return {
    id: photo.id,
    src: photo.thumbUrl,
    openLabel: messages.album.open(photo.name),
    badges: badges(photo, messages),
    selectLabel: messages.album.select(photo.name),
  };
}

// Photos are internal unless made public, so only public ones are marked.
function badges(
  photo: PhotoRow,
  messages: Messages,
): readonly ImageGridBadge[] {
  return [
    ...visibilityBadge(photo.visibility, messages),
    ...ownBadge(photo.uploader, messages),
  ];
}

function visibilityBadge(
  visibility: Visibility,
  messages: Messages,
): readonly ImageGridBadge[] {
  switch (visibility) {
    case "internal":
      return [];
    case "public":
      return [
        {
          label: messages.album.publicBadge,
          glyph: glyphs.globe,
          tone: "primary",
        },
      ];
  }
}

function ownBadge(
  uploader: Uploader,
  messages: Messages,
): readonly ImageGridBadge[] {
  switch (uploader.kind) {
    case "me":
      return [
        { label: messages.album.ownBadge, glyph: glyphs.user, tone: "neutral" },
      ];
    case "person":
    case "unknown":
      return [];
  }
}

function viewer(props: Props, messages: Messages, format: Format): ReactNode {
  const viewer = props.state.viewer;
  switch (viewer.kind) {
    case "closed":
      return null;
    case "open":
      return (
        <OrgImageViewer
          isOpen
          title={messages.viewer.title(viewer.position, viewer.total)}
          details={viewerDetails(viewer.photo, props, messages, format)}
          src={viewer.photo.largeUrl}
          alt={viewer.photo.name}
          badges={badges(viewer.photo, messages)}
          previous={{
            label: messages.viewer.previous,
            onPress: props.onPrevious,
          }}
          next={{ label: messages.viewer.next, onPress: props.onNext }}
          hasPrevious={viewer.position > 1}
          hasNext={viewer.position < viewer.total}
          download={{
            label: messages.viewer.download,
            href: viewer.photo.downloadUrl,
          }}
          closeLabel={messages.viewer.close}
          onClose={props.onCloseViewer}
        />
      );
  }
}

/**
 * What the viewer shows beside a photo on request: its event, when it was
 * taken if known, and when and by whom it was uploaded. The file name is
 * left out; it says nothing to the people looking at the photos.
 */
function viewerDetails(
  photo: PhotoRow,
  props: Props,
  messages: Messages,
  format: Format,
): ImageViewerDetails {
  return {
    showLabel: messages.viewer.showDetails,
    hideLabel: messages.viewer.hideDetails,
    title: messages.viewer.details,
    rows: [
      ...eventRow(props.state.album, messages, format),
      ...takenRow(photo, messages, format),
      {
        label: messages.viewer.uploadedAt,
        value: format.dateTime(new Date(photo.uploadedAt), "short"),
      },
      { label: messages.viewer.uploadedBy, value: photo.uploadedBy },
    ],
  };
}

function eventRow(
  album: AlbumState["album"],
  messages: Messages,
  format: Format,
): readonly { label: string; value: string }[] {
  switch (album.kind) {
    case "loading":
    case "failed":
    case "missing":
      return [];
    case "loaded":
      return [
        {
          label: messages.viewer.event,
          value: messages.viewer.eventValue(
            album.title,
            format.date(dayOf(album.firstDay), "long"),
          ),
        },
      ];
  }
}

function takenRow(
  photo: PhotoRow,
  messages: Messages,
  format: Format,
): readonly { label: string; value: string }[] {
  const taken = photo.takenAt;
  switch (taken.kind) {
    case "unknown":
      return [];
    case "known":
      return [
        {
          label: messages.viewer.takenAt,
          value: format.dateTime(new Date(taken.at), "short"),
        },
      ];
  }
}

function confirm(props: Props, messages: Messages): ReactNode {
  const dialog = props.state.dialog;
  switch (dialog.kind) {
    case "none":
      return null;
    case "confirmDelete":
      return (
        <OrgConfirmDialog
          isOpen
          title={messages.delete.title(dialog.count)}
          description={messages.delete.description}
          confirmLabel={messages.delete.confirm}
          cancelLabel={messages.delete.cancel}
          confirmState={dialog.state}
          onConfirm={props.onConfirmDelete}
          onClose={props.onCloseDialog}
        />
      );
  }
}

function toastState(
  toast: AlbumState["toast"],
  messages: Messages,
): ToastState {
  switch (toast.kind) {
    case "none":
      return { status: "none" };
    case "deleted":
      return shown(toast.key, messages.changed.deleted(toast.count));
    case "madePublic":
      return shown(toast.key, messages.changed.madePublic(toast.count));
    case "madeInternal":
      return shown(toast.key, messages.changed.madeInternal(toast.count));
  }
}

function shown(key: number, message: string): ToastState {
  return { status: "shown", key: String(key), message };
}

/** The local midnight of a day in the form YYYY-MM-DD, for formatting. */
function dayOf(day: string): Date {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
}

function enabledIf(isEnabled: boolean): "enabled" | "disabled" {
  switch (isEnabled) {
    case true:
      return "enabled";
    case false:
      return "disabled";
  }
}
