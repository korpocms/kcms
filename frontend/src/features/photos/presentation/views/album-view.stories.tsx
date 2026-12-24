import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { type AlbumState, AlbumView, type PhotoRow } from "./album-view";
import { storyPicture } from "./picture.stories-data";

function photo(index: number, isPublic: boolean): PhotoRow {
  const name = `IMG_${2041 + index}.jpg`;
  return {
    id: `p-${index}`,
    name,
    visibility: isPublic ? "public" : "internal",
    takenAt: { kind: "known", at: `2026-12-12T2${index % 4}:04:05Z` },
    uploadedAt: "2026-12-13T10:00:00Z",
    uploadedBy: "Max Muster",
    thumbUrl: storyPicture(index),
    largeUrl: storyPicture(index),
    downloadUrl: "#download",
  };
}

const internal = [0, 1, 2, 3, 4, 5, 6].map((index) => photo(index, false));
const published = [7, 8].map((index) => photo(index, true));

const loaded: AlbumState = {
  album: {
    kind: "loaded",
    title: "Weihnachtskneipe",
    firstDay: "2026-12-12",
    photoCount: 9,
    groups: [
      { id: "internal", photos: internal },
      { id: "public", photos: published },
    ],
    canUpload: true,
  },
  filter: { visibility: ["internal", "public"], grouping: "visibility" },
  selection: {
    isActive: false,
    ids: [],
    canMakePublic: false,
    canMakeInternal: false,
    canDelete: false,
    busy: false,
    canSelectAll: true,
    download: { kind: "available", href: "#zip" },
  },
  uploads: [],
  viewer: { kind: "closed" },
  dialog: { kind: "none" },
  notice: "none",
  toast: { kind: "none" },
};

const meta = preview.meta({
  title: "Features/Photos/Album",
  component: AlbumView,
  parameters: {
    layout: "padded",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    albumsHref: "#fotos",
    onVisibilityFilter: fn(),
    onGrouping: fn(),
    onFilterReset: fn(),
    onStartSelecting: fn(),
    onStopSelecting: fn(),
    onSelectionChange: fn(),
    onSelectAll: fn(),
    onMakePublic: fn(),
    onMakeInternal: fn(),
    onDelete: fn(),
    onConfirmDelete: fn(),
    onCloseDialog: fn(),
    onAddFiles: fn(),
    onOpen: fn(),
    onPrevious: fn(),
    onNext: fn(),
    onCloseViewer: fn(),
  },
});

/** Looking at the photos: no checkboxes, a photo opens large. */
export const Grouped = meta.story({
  play: async ({ args, canvas }) => {
    await expect(canvas.queryAllByRole("checkbox")).toEqual([]);
    const [start] = canvas.getAllByRole("button", { name: "Auswählen" });
    await userEvent.click(start);
    await expect(args.onStartSelecting).toHaveBeenCalled();
    await expect(
      canvas.getAllByRole("heading", { name: "Intern (7)" }),
    ).toHaveLength(2);
    await expect(canvas.getAllByText("öffentlich")).not.toHaveLength(0);
    const [open] = canvas.getAllByRole("button", {
      name: "IMG_2043.jpg groß ansehen",
    });
    await userEvent.click(open);
    await expect(args.onOpen).toHaveBeenCalledWith("p-2");
  },
});

export const Ungrouped = meta.story({
  args: {
    state: {
      ...loaded,
      filter: { visibility: ["internal", "public"], grouping: "none" },
      album: {
        ...loaded.album,
        groups: [{ id: "all", photos: [...internal, ...published] }],
      } as AlbumState["album"],
    },
  },
});

const selecting: AlbumState["selection"] = {
  ...loaded.selection,
  isActive: true,
};

/** After "Auswählen": checkboxes, and a photo is selected by pressing it. */
export const Selecting = meta.story({
  args: { state: { ...loaded, selection: selecting } },
  play: async ({ args, canvas }) => {
    await expect(canvas.getAllByText("Noch kein Foto ausgewählt")).toHaveLength(
      2,
    );
    const [photo] = canvas.getAllByRole("button", {
      name: "IMG_2043.jpg auswählen",
    });
    await userEvent.click(photo);
    await expect(args.onSelectionChange).toHaveBeenCalledWith(["p-2"]);
    await expect(args.onOpen).not.toHaveBeenCalled();
    const [done] = canvas.getAllByRole("button", { name: "Fertig" });
    await userEvent.click(done);
    await expect(args.onStopSelecting).toHaveBeenCalled();
  },
});

/** Photos chosen: the bar shows what can be done with them. */
export const Selected = meta.story({
  args: {
    state: {
      ...loaded,
      selection: {
        ...selecting,
        ids: ["p-0", "p-2", "p-7"],
        canMakePublic: true,
        canMakeInternal: true,
        canDelete: true,
      },
    },
  },
  play: async ({ args, canvas }) => {
    await expect(canvas.getAllByText("3 ausgewählt")).toHaveLength(2);
    await expect(
      canvas.getAllByRole("button", {
        name: "IMG_2043.jpg auswählen",
        pressed: true,
      }),
    ).toHaveLength(2);
    const [makePublic] = canvas.getAllByRole("button", {
      name: "Öffentlich machen",
    });
    await userEvent.click(makePublic);
    await expect(args.onMakePublic).toHaveBeenCalled();
  },
});

/** Every photo chosen: "Alle auswählen" is gone. */
export const AllSelected = meta.story({
  args: {
    state: {
      ...loaded,
      selection: {
        ...selecting,
        ids: [...internal, ...published].map((entry) => entry.id),
        canMakePublic: true,
        canMakeInternal: true,
        canDelete: true,
        canSelectAll: false,
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryAllByRole("button", { name: "Alle auswählen" }),
    ).toEqual([]);
  },
});

/** An uploader without the right to change the Sichtbarkeit. */
export const SelectedOwnPhotos = meta.story({
  args: {
    state: {
      ...loaded,
      selection: { ...selecting, ids: ["p-0"], canDelete: true },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryAllByRole("button", { name: "Öffentlich machen" }),
    ).toEqual([]);
  },
});

/** More photos chosen than one download holds. */
export const SelectedTooManyToDownload = meta.story({
  args: {
    state: {
      ...loaded,
      selection: {
        ...selecting,
        ids: ["p-0", "p-1"],
        canMakePublic: true,
        canDelete: true,
        download: { kind: "tooMany", max: 150 },
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Höchstens 150 Fotos auf einmal herunterladen"),
    ).toHaveLength(2);
  },
});

export const Uploading = meta.story({
  args: {
    state: {
      ...loaded,
      uploads: [
        { id: "u-1", name: "IMG_3001.jpg", status: { kind: "done" } },
        {
          id: "u-2",
          name: "IMG_3002.heic",
          status: { kind: "sending", fraction: 0.4 },
        },
        { id: "u-3", name: "IMG_3003.jpg", status: { kind: "waiting" } },
        {
          id: "u-4",
          name: "Scan.tiff",
          status: { kind: "failed", problem: "unreadable" },
        },
      ],
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Hochgeladen")).toHaveLength(2);
  },
});

export const Empty = meta.story({
  args: {
    state: {
      ...loaded,
      album: {
        ...loaded.album,
        photoCount: 0,
        groups: [
          { id: "internal", photos: [] },
          { id: "public", photos: [] },
        ],
      } as AlbumState["album"],
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryAllByRole("button", { name: "Auswählen" }),
    ).toEqual([]);
  },
});

const readOnly = {
  ...loaded.album,
  canUpload: false,
} as AlbumState["album"];

/** Someone who may only look: no upload, but "Auswählen" to download. */
export const ReadOnly = meta.story({
  args: { state: { ...loaded, album: readOnly } },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByText("Fotos hierher ziehen")).toEqual([]);
    await expect(
      canvas.getAllByRole("button", { name: "Auswählen" }),
    ).toHaveLength(2);
  },
});

/** Someone who may only look, with photos chosen: only the download. */
export const ReadOnlySelected = meta.story({
  args: {
    state: {
      ...loaded,
      album: readOnly,
      selection: { ...selecting, ids: ["p-0"] },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("link", { name: "Herunterladen" }),
    ).toHaveLength(2);
    await expect(
      canvas.queryAllByRole("button", { name: "Endgültig löschen …" }),
    ).toEqual([]);
  },
});

export const Viewing = meta.story({
  args: {
    state: {
      ...loaded,
      viewer: {
        kind: "open",
        photo: internal[2] ?? photo(2, false),
        position: 3,
        total: 9,
      },
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByRole("dialog", { name: "Foto 3 von 9" }),
    ).not.toHaveLength(0);
  },
});

export const ConfirmingDelete = meta.story({
  args: {
    state: {
      ...loaded,
      selection: {
        ...selecting,
        ids: ["p-0", "p-2"],
        canMakePublic: true,
        canDelete: true,
      },
      dialog: { kind: "confirmDelete", count: 2, state: "enabled" },
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByRole("alertdialog", { name: "2 Fotos endgültig löschen?" }),
    ).not.toHaveLength(0);
  },
});

export const Missing = meta.story({
  args: { state: { ...loaded, album: { kind: "missing" } } },
});

export const Loading = meta.story({
  args: { state: { ...loaded, album: { kind: "loading" } } },
});

export const ChangeFailed = meta.story({
  args: { state: { ...loaded, notice: "failed" } },
});
