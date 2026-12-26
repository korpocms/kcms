import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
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
  UploadProblem,
  Uploader,
  UploadRow,
  Visibility,
} from "../views/album-view";
import { handOverUploads, takeUploads } from "./pending-uploads";
import { type PhotosSemesters, useUploadPanel } from "./use-upload-panel";
import type { PhotosNavigation } from "./use-albums-view-model";
import { PHOTOS_QUERY_KEY } from "./photos-query-key";

const EVERY_VISIBILITY: readonly Visibility[] = ["internal", "public"];

type Toast = AlbumState["toast"];

/**
 * The album of an event: its photos with the filter, the selection and
 * what it allows, uploads one after the other, the photo looked at large,
 * and the changes of Sichtbarkeit and deletions.
 */
export function useAlbumViewModel(
  facade: PhotosFacade,
  eventId: string,
  navigation: PhotosNavigation,
  semesters: PhotosSemesters | undefined,
) {
  const queryClient = useQueryClient();
  const albumKey = [...PHOTOS_QUERY_KEY, "album", eventId];
  const album = useQuery({
    queryKey: albumKey,
    queryFn: () => facade.album(eventId),
  });
  const [visibility, setVisibility] =
    useState<readonly Visibility[]>(EVERY_VISIBILITY);
  // null keeps everyone selected, also those who upload later.
  const [uploaderIds, setUploaderIds] = useState<readonly string[] | null>(
    null,
  );
  const [grouping, setGrouping] = useState<Grouping>("visibility");
  const [isSelecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [uploads, setUploads] = useState<readonly UploadRow[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"none" | "confirm" | "deleting">("none");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<AlbumState["notice"]>("none");
  const [toast, setToast] = useState<Toast>({ kind: "none" });
  const queue = useRef<{ id: string; file: File }[]>([]);
  const running = useRef(false);
  const counter = useRef(0);

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: PHOTOS_QUERY_KEY });

  const setStatus = (id: string, status: UploadRow["status"]) =>
    setUploads((current) =>
      current.map((upload) =>
        upload.id === id ? { ...upload, status } : upload,
      ),
    );

  const run = async () => {
    if (running.current) {
      return;
    }
    running.current = true;
    for (
      let next = queue.current.shift();
      next !== undefined;
      next = queue.current.shift()
    ) {
      const { id, file } = next;
      setStatus(id, { kind: "sending", fraction: 0 });
      try {
        const outcome = await facade.upload(eventId, file, (fraction) =>
          setStatus(id, { kind: "sending", fraction }),
        );
        if (outcome.kind === "uploaded") {
          setStatus(id, { kind: "done" });
          await refresh();
        } else {
          setStatus(id, { kind: "failed", problem: outcome.kind });
        }
      } catch {
        setStatus(id, {
          kind: "failed",
          problem: "failed" satisfies UploadProblem,
        });
      }
    }
    running.current = false;
  };

  const addFiles = (files: readonly File[]) => {
    const added = files.map((file) => {
      counter.current += 1;
      return { id: `upload-${counter.current}`, file };
    });
    queue.current.push(...added);
    setUploads((current) => [
      ...current,
      ...added.map(({ id, file }) => ({
        id,
        name: file.name,
        status: { kind: "waiting" } as const,
      })),
    ]);
    void run();
  };

  // The same upload panel as on the page "Fotos"; photos for another
  // event go to that album.
  const panel = useUploadPanel(facade, semesters, (target, files) => {
    if (target === eventId) {
      addFiles(files);
      return;
    }
    handOverUploads(target, files);
    navigation.openAlbum(target);
  });

  // Photos chosen on the page "Fotos" for this album start once it opens.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once per album
  useEffect(() => {
    const files = takeUploads(eventId);
    if (files.length > 0) {
      addFiles(files);
    }
  }, [eventId]);

  const loaded: Album | null =
    album.data?.kind === "album" ? album.data.album : null;
  const rows = (loaded?.photos ?? []).map((photo) => row(photo, facade));
  const uploaders = uploadersOf(rows);
  const everyUploader = uploaders.map((option) => option.id);
  // Only uploaders still in the album count, and with fewer than two the
  // filter is not offered, so a choice left over shows everyone.
  const keptUploaders = (uploaderIds ?? []).filter((id) =>
    everyUploader.includes(id),
  );
  const selectedUploaders =
    everyUploader.length < 2 || keptUploaders.length === 0
      ? everyUploader
      : keptUploaders;
  const shownGrouping: Grouping =
    grouping === "uploader" && everyUploader.length < 2
      ? "visibility"
      : grouping;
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
    counter.current += 1;
    setToast({ kind, count, key: counter.current });
  };

  const applied = (outcome: ChangeOutcome): boolean => {
    switch (outcome.kind) {
      case "changed":
        queryClient.setQueryData(albumKey, {
          kind: "album",
          album: outcome.album,
        });
        void queryClient.invalidateQueries({
          queryKey: [...PHOTOS_QUERY_KEY, "albums"],
        });
        setSelected([]);
        setNotice("none");
        return true;
      case "unknownPhoto":
      case "unknownEvent":
        setNotice("unknownPhoto");
        void refresh();
        return false;
    }
  };

  const changeVisibility = async (isPublic: boolean) => {
    const ids = selectedIds;
    setBusy(true);
    try {
      if (applied(await facade.setVisibility(eventId, ids, isPublic))) {
        showToast(isPublic ? "madePublic" : "madeInternal", ids.length);
      }
    } catch {
      setNotice("failed");
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    const ids = selectedIds;
    setDialog("deleting");
    try {
      if (applied(await facade.delete(eventId, ids))) {
        showToast("deleted", ids.length);
      }
    } catch {
      setNotice("failed");
    } finally {
      setDialog("none");
    }
  };

  const albumState = ((): AlbumState["album"] => {
    if (album.isPending) {
      return { kind: "loading" };
    }
    if (album.isError) {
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
    filter: {
      visibility,
      uploaders,
      selectedUploaders,
      grouping: shownGrouping,
    },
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
    uploads,
    viewer:
      openPhoto === null || openPhoto === undefined
        ? { kind: "closed" }
        : {
            kind: "open",
            photo: openPhoto,
            position: openIndex + 1,
            total: ordered.length,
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
    onVisibilityFilter: (ids: readonly string[]) => {
      const changed = EVERY_VISIBILITY.filter((id) => ids.includes(id));
      setVisibility(changed.length === 0 ? EVERY_VISIBILITY : changed);
    },
    onUploaderFilter: (ids: readonly string[]) => {
      const kept = everyUploader.filter((id) => ids.includes(id));
      setUploaderIds(
        kept.length === 0 || kept.length === everyUploader.length ? null : kept,
      );
    },
    onGrouping: setGrouping,
    onFilterReset: () => {
      setVisibility(EVERY_VISIBILITY);
      setUploaderIds(null);
      setGrouping("visibility");
    },
    onStartSelecting: () => setSelecting(true),
    onStopSelecting: () => {
      setSelecting(false);
      setSelected([]);
    },
    onSelectionChange: setSelected,
    onSelectAll: () =>
      setSelected([
        ...new Set([...selectedIds, ...shown.map((photo) => photo.id)]),
      ]),
    onMakePublic: () => void changeVisibility(true),
    onMakeInternal: () => void changeVisibility(false),
    onDelete: () => setDialog("confirm"),
    onConfirmDelete: () => void confirmDelete(),
    onCloseDialog: () => setDialog("none"),
    onAddFiles: addFiles,
    onUploadPanel: () => panel.open({ query: "", semesterIds: null, eventId }),
    uploadPanel: panel.props,
    onOpen: setOpenId,
    onPrevious: () => setOpenId(ordered[openIndex - 1]?.id ?? openId),
    onNext: () => setOpenId(ordered[openIndex + 1]?.id ?? openId),
    onCloseViewer: () => setOpenId(null),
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
