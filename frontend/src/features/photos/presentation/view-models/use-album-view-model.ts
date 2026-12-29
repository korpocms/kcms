import { useRef, useState } from "react";
import { defineRead, latestData } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import {
  type ReportedOutcome,
  useChange,
} from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import {
  type Album,
  type ChangeOutcome,
  MAX_ARCHIVE,
  type Photo,
  type PhotosFacade,
} from "../../domain/public-api/photos-facade";
import type {
  AlbumState,
  Grouping,
  PhotoGroup,
  PhotoRow,
  Uploader,
  Visibility,
} from "../views/album-view";
import { usePageFilters } from "../../../../core/search-query/public-api/page-filters";
import { startPhotoUploads, type UploadTarget } from "./photo-uploads";
import { type PhotosSemesters, useUploadPanel } from "./use-upload-panel";
import { PHOTOS_QUERY_KEY } from "./photos-query-key";

const EVERY_VISIBILITY: readonly Visibility[] = ["internal", "public"];

type Toast = AlbumState["toast"];

const albumRead = (facade: PhotosFacade, eventId: string) =>
  defineRead({
    key: [...PHOTOS_QUERY_KEY, "album", eventId],
    run: (signal) => facade.album(eventId, signal),
  });

/**
 * The album of an event: its photos with the filter, the selection and
 * what it allows, the upload panel, whose uploads run on outside the
 * album, the photo looked at large, and the changes of Sichtbarkeit and
 * deletions.
 */
export function useAlbumViewModel(
  facade: PhotosFacade,
  eventId: string,
  semesters: PhotosSemesters | undefined,
) {
  const cache = useReadCache();
  const album = useRead(albumRead(facade, eventId));
  const [isSelecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [isFullScreen, setFullScreen] = useState(false);
  const [dialog, setDialog] = useState<"none" | "confirm" | "deleting">("none");
  const [notice, setNotice] = useState<AlbumState["notice"]>("none");
  const [toast, setToast] = useState<Toast>({ kind: "none" });
  const toastKey = useRef(0);
  const refresh = () => cache.invalidate(PHOTOS_QUERY_KEY);

  // Uploads run outside the album, so they go on when the user leaves it;
  // each photo that arrives shows in its album.
  const upload = (target: UploadTarget, files: readonly File[]) =>
    startPhotoUploads(facade, target, files, () => {
      void refresh();
    });

  // The same upload panel as on the page "Fotos".
  const panel = useUploadPanel(facade, semesters, upload);

  const loaded: Album | null = latestData(album) ?? null;
  const rows = (loaded?.photos ?? []).map((photo) => row(photo, facade));
  const uploaders = uploadersOf(rows);
  const everyUploader = uploaders.map((option) => option.id);
  // With fewer than two uploaders the uploader filter and grouping are
  // not offered, so a choice left over shows everyone.
  const byUploader = everyUploader.length > 1;
  const filters = usePageFilters([
    { kind: "multi", id: "visibility", options: EVERY_VISIBILITY },
    ...(byUploader
      ? [{ kind: "multi" as const, id: "uploader", options: everyUploader }]
      : []),
    {
      kind: "single",
      id: "grouping",
      showsOnly: true,
      options: ["visibility", ...(byUploader ? ["uploader"] : []), "none"],
    },
  ]);
  const visibility = filters.selected("visibility");
  const selectedUploaders = byUploader
    ? filters.selected("uploader")
    : everyUploader;
  const shownGrouping = groupingOf(filters.selected("grouping")[0]);
  const shown = rows.filter(
    (photo) =>
      visibility.includes(photo.visibility) &&
      selectedUploaders.includes(uploaderId(photo.uploader)),
  );
  const groups = groupsOf(shown, shownGrouping, uploaders);
  const ordered = groups.flatMap((group) => group.photos);
  // Photos the filter hides leave the selection, so its actions and their
  // reasons only concern photos on screen.
  const shownIds = new Set(shown.map((photo) => photo.id));
  const selectedIds = selected.filter((id) => shownIds.has(id));
  const deletable = new Set(
    (loaded?.photos ?? [])
      .filter((photo) => photo.canDelete)
      .map((photo) => photo.id),
  );
  const undeletable = selectedIds.filter((id) => !deletable.has(id)).length;
  const openIndex = ordered.findIndex((photo) => photo.id === openId);
  const canChangeVisibility = loaded?.canChangeVisibility ?? false;
  const visibilityOf = new Map(
    rows.map((photo) => [photo.id, photo.visibility]),
  );

  const showToast = (kind: Exclude<Toast["kind"], "none">, count: number) => {
    toastKey.current += 1;
    setToast({ kind, count, key: toastKey.current });
  };

  const applied = (outcome: ReportedOutcome<ChangeOutcome>): boolean => {
    switch (outcome.kind) {
      case "changed":
        cache.set(albumRead(facade, eventId), outcome.album);
        void cache.invalidate([...PHOTOS_QUERY_KEY, "albums"]);
        setSelected([]);
        setNotice("none");
        return true;
      case "unknownPhoto":
      case "unknownEvent":
        setNotice("unknownPhoto");
        void refresh();
        return false;
      case "serverError":
      case "timeout":
      case "unreachable":
      case "invalidResponse":
        setNotice("failed");
        return false;
    }
  };

  const visibilityChange = useChange({
    run: (change: { ids: readonly string[]; isPublic: boolean }) =>
      facade.setVisibility(eventId, change.ids, change.isPublic),
    onOutcome: (outcome, { ids, isPublic }) => {
      if (applied(outcome)) {
        showToast(isPublic ? "madePublic" : "madeInternal", ids.length);
      }
    },
  });
  const busy = visibilityChange.isRunning;
  const changeVisibility = (ids: readonly string[], isPublic: boolean) =>
    visibilityChange.start({ ids, isPublic });

  const deletion = useChange({
    run: (ids: readonly string[]) => facade.delete(eventId, ids),
    onOutcome: (outcome, ids) => {
      if (applied(outcome)) {
        showToast("deleted", ids.length);
      }
      setDialog("none");
    },
  });
  const confirmDelete = () => {
    setDialog("deleting");
    deletion.start(selectedIds);
  };

  const albumState = ((): AlbumState["album"] => {
    if (album.kind === "idle" || album.kind === "loading") {
      return { kind: "loading" };
    }
    if (album.kind === "failed") {
      return { kind: "failed" };
    }
    if (loaded === null) {
      return { kind: "missing" };
    }
    return {
      kind: "loaded",
      title: loaded.title,
      firstDay: loaded.firstDay,
      photoCount: loaded.photos.length,
      shownCount: groups.reduce((sum, group) => sum + group.photos.length, 0),
      groups,
      canUpload: loaded.canUpload,
    };
  })();

  const openPhoto = openIndex < 0 ? null : ordered[openIndex];

  const state: AlbumState = {
    album: albumState,
    filter: { sections: filters.sections, uploaders },
    selection: {
      isActive: isSelecting,
      ids: selectedIds,
      canMakePublic:
        canChangeVisibility &&
        selectedIds.some((id) => visibilityOf.get(id) === "internal"),
      canMakeInternal:
        canChangeVisibility &&
        selectedIds.some((id) => visibilityOf.get(id) === "public"),
      // Uploading and deleting own photos are one permission.
      delete: !loaded?.canUpload
        ? { kind: "hidden" }
        : undeletable === 0
          ? { kind: "available" }
          : { kind: "othersSelected", count: undeletable },
      busy,
      canSelectAll: shown.some((photo) => !selectedIds.includes(photo.id)),
      download:
        selectedIds.length > MAX_ARCHIVE
          ? { kind: "tooMany", max: MAX_ARCHIVE }
          : {
              kind: "available",
              href: facade.archiveUrl(
                eventId,
                selectedIds,
                loaded?.title ?? "",
              ),
            },
    },
    viewer:
      openPhoto === null || openPhoto === undefined
        ? { kind: "closed" }
        : {
            kind: "open",
            photo: openPhoto,
            position: openIndex + 1,
            total: ordered.length,
            isFullScreen,
            canChangeVisibility,
            busy,
          },
    dialog:
      dialog === "none"
        ? { kind: "none" }
        : {
            kind: "confirmDelete",
            count: selectedIds.length,
            state: dialog === "deleting" ? "pending" : "enabled",
          },
    notice,
    toast,
  };

  return {
    state,
    onFilterReset: filters.reset,
    // The panel's actions concern one photo, the selection's several; one
    // at a time keeps them apart.
    onStartSelecting: () => {
      setSelecting(true);
      setOpenId(null);
      setFullScreen(false);
    },
    onStopSelecting: () => {
      setSelecting(false);
      setSelected([]);
    },
    onSelectionChange: setSelected,
    onSelectAll: () =>
      setSelected([
        ...new Set([...selectedIds, ...shown.map((photo) => photo.id)]),
      ]),
    onMakePublic: () => changeVisibility(selectedIds, true),
    onMakeInternal: () => changeVisibility(selectedIds, false),
    onSetPhotoVisibility: (isPublic: boolean) =>
      changeVisibility(openPhoto ? [openPhoto.id] : [], isPublic),
    onDelete: () => setDialog("confirm"),
    onConfirmDelete: confirmDelete,
    onCloseDialog: () => setDialog("none"),
    onUploadPanel: () => panel.open({ query: "", semesterIds: null, eventId }),
    uploadPanel: panel.props,
    onOpen: setOpenId,
    onExpand: () => setFullScreen(true),
    onPrevious: () => setOpenId(ordered[openIndex - 1]?.id ?? openId),
    onNext: () => setOpenId(ordered[openIndex + 1]?.id ?? openId),
    onCloseViewer: () => setFullScreen(false),
    onClosePanel: () => {
      setOpenId(null);
      setFullScreen(false);
    },
  };
}

function row(photo: Photo, facade: PhotosFacade): PhotoRow {
  return {
    id: photo.id,
    name: photo.originalName,
    visibility: photo.isPublic ? "public" : "internal",
    takenAt:
      photo.takenAt === null
        ? { kind: "unknown" }
        : { kind: "known", at: photo.takenAt },
    uploadedAt: photo.uploadedAt,
    uploadedBy: photo.uploadedBy,
    uploader: photo.isOwn
      ? { kind: "me" }
      : photo.uploadedBy === ""
        ? { kind: "unknown" }
        : { kind: "person", name: photo.uploadedBy },
    thumbUrl: facade.photoUrl(photo.id, "thumb", photo.originalName, false),
    largeUrl: facade.photoUrl(photo.id, "large", photo.originalName, false),
    downloadUrl: facade.photoUrl(
      photo.id,
      "original",
      photo.originalName,
      true,
    ),
  };
}

// ponytail: others are told apart by name, as the API gives no ID; two
// members of the same name share a filter entry.
function uploaderId(uploader: Uploader): string {
  switch (uploader.kind) {
    case "me":
      return "me";
    case "person":
      return `person:${uploader.name}`;
    case "unknown":
      return "unknown";
  }
}

/** Everyone who uploaded one of the photos: the user, others by name, the unknown. */
function uploadersOf(
  rows: readonly PhotoRow[],
): readonly { readonly id: string; readonly uploader: Uploader }[] {
  const byId = new Map(
    rows.map((photo) => [uploaderId(photo.uploader), photo.uploader]),
  );
  const rank = (uploader: Uploader) =>
    uploader.kind === "me" ? 0 : uploader.kind === "person" ? 1 : 2;
  return [...byId]
    .map(([id, uploader]) => ({ id, uploader }))
    .sort(
      (a, b) =>
        rank(a.uploader) - rank(b.uploader) ||
        (a.uploader.kind === "person" && b.uploader.kind === "person"
          ? a.uploader.name.localeCompare(b.uploader.name, "de")
          : 0),
    );
}

function groupsOf(
  shown: readonly PhotoRow[],
  grouping: Grouping,
  uploaders: readonly { readonly id: string; readonly uploader: Uploader }[],
): readonly PhotoGroup[] {
  switch (grouping) {
    case "visibility":
      return EVERY_VISIBILITY.map((visibility) => ({
        id: visibility,
        heading: { kind: "visibility", visibility },
        photos: shown.filter((photo) => photo.visibility === visibility),
      }));
    case "uploader":
      return uploaders.map(({ id, uploader }) => ({
        id,
        heading: { kind: "uploader", uploader },
        photos: shown.filter((photo) => uploaderId(photo.uploader) === id),
      }));
    case "none":
      return [{ id: "all", heading: { kind: "none" }, photos: shown }];
  }
}

/** The grouping a section's ID names, by visibility unless another. */
function groupingOf(id: string | undefined): Grouping {
  return id === "uploader" || id === "none" ? id : "visibility";
}
