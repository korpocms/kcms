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
  UploadRow,
  Visibility,
} from "../views/album-view";
import { takeUploads } from "./pending-uploads";
import { PHOTOS_QUERY_KEY } from "./use-albums-view-model";

const EVERY_VISIBILITY: readonly Visibility[] = ["internal", "public"];

type Toast = AlbumState["toast"];

/**
 * The album of an event: its photos with the filter, the selection and
 * what it allows, uploads one after the other, the photo looked at large,
 * and the changes of Sichtbarkeit and deletions.
 */
export function useAlbumViewModel(facade: PhotosFacade, eventId: string) {
  const queryClient = useQueryClient();
  const albumKey = [...PHOTOS_QUERY_KEY, "album", eventId];
  const album = useQuery({
    queryKey: albumKey,
    queryFn: () => facade.album(eventId),
  });
  const [visibility, setVisibility] =
    useState<readonly Visibility[]>(EVERY_VISIBILITY);
  const [grouping, setGrouping] = useState<Grouping>("visibility");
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
  const shown = rows.filter((photo) => visibility.includes(photo.visibility));
  const groups: readonly PhotoGroup[] =
    grouping === "visibility"
      ? EVERY_VISIBILITY.map((id) => ({
          id,
          photos: shown.filter((photo) => photo.visibility === id),
        }))
      : [{ id: "all", photos: shown }];
  const ordered = groups.flatMap((group) => group.photos);
  const selectable = new Set(
    rows.filter((photo) => photo.isSelectable).map((photo) => photo.id),
  );
  const selectedIds = selected.filter((id) => selectable.has(id));
  const deletable = new Set(
    (loaded?.photos ?? [])
      .filter((photo) => photo.canDelete)
      .map((photo) => photo.id),
  );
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
      groups,
      canUpload: loaded.canUpload,
      isSelectable: selectable.size > 0,
    };
  })();

  const openPhoto = openIndex < 0 ? null : ordered[openIndex];

  const state: AlbumState = {
    album: albumState,
    filter: { visibility, grouping },
    selection: {
      ids: selectedIds,
      canMakePublic:
        canChangeVisibility &&
        selectedIds.some((id) => visibilityOf.get(id) === "internal"),
      canMakeInternal:
        canChangeVisibility &&
        selectedIds.some((id) => visibilityOf.get(id) === "public"),
      canDelete:
        selectedIds.length > 0 && selectedIds.every((id) => deletable.has(id)),
      busy,
      canSelectAll: shown.some(
        (photo) => photo.isSelectable && !selectedIds.includes(photo.id),
      ),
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
    onGrouping: setGrouping,
    onFilterReset: () => {
      setVisibility(EVERY_VISIBILITY);
      setGrouping("visibility");
    },
    onSelectionChange: setSelected,
    onSelectAll: () =>
      setSelected([
        ...new Set([
          ...selectedIds,
          ...shown
            .filter((photo) => photo.isSelectable)
            .map((photo) => photo.id),
        ]),
      ]),
    onMakePublic: () => void changeVisibility(true),
    onMakeInternal: () => void changeVisibility(false),
    onDelete: () => setDialog("confirm"),
    onConfirmDelete: () => void confirmDelete(),
    onCloseDialog: () => setDialog("none"),
    onAddFiles: addFiles,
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
    thumbUrl: facade.photoUrl(photo.id, "thumb", photo.originalName, false),
    largeUrl: facade.photoUrl(photo.id, "large", photo.originalName, false),
    downloadUrl: facade.photoUrl(
      photo.id,
      "original",
      photo.originalName,
      true,
    ),
    // Everyone who sees a photo may select it, if only to download it.
    isSelectable: true,
  };
}
