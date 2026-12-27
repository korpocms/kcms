import { expect, fn, screen, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type AlbumState,
  AlbumView,
  type PhotoRow,
  type Uploader,
} from "./album-view";
import { closedPanel } from "./upload-panel.stories-data";
import { storyPicture } from "./picture.stories-data";

/** A single section as the page builds it, for the stories. */
function singleSection(
  id: string,
  ids: readonly string[],
  selectedId = ids[0] ?? "",
) {
  return {
    kind: "single" as const,
    id,
    selectedId,
    defaultId: ids[0] ?? "",
    isSet: selectedId !== (ids[0] ?? ""),
    onUnset: fn(),
    options: ids.map((option) => ({ id: option, onSelect: fn() })),
  };
}

/** A multi section as the page keeps it, for the stories. */
function multiSection(
  id: string,
  ids: readonly string[],
  selectedIds: readonly string[] = ids,
) {
  return {
    kind: "multi" as const,
    id,
    selectedIds,
    defaultIds: ids,
    isSet: selectedIds.length !== ids.length,
    onUnset: fn(),
    onChange: fn(),
    options: ids.map((option) => ({ id: option })),
  };
}

const UPLOADER_IDS = ["me", "person:Erika Beispiel", "person:Max Muster"];

/** The album's filter with the uploaders and grouping given. */
function albumFilter(
  selectedUploaders: readonly string[] = UPLOADER_IDS,
  grouping = "visibility",
) {
  return [
    multiSection("visibility", ["internal", "public"]),
    multiSection("uploader", UPLOADER_IDS, selectedUploaders),
    singleSection("grouping", ["visibility", "uploader", "none"], grouping),
  ];
}

const ME: Uploader = { kind: "me" };
const MAX: Uploader = { kind: "person", name: "Max Muster" };
const ERIKA: Uploader = { kind: "person", name: "Erika Beispiel" };

/** Photos 0, 1 and 7 are the user's own; the others are by Max or Erika. */
function uploaderOf(index: number): Uploader {
  return [0, 1, 7].includes(index) ? ME : [6, 8].includes(index) ? ERIKA : MAX;
}

function photo(index: number, isPublic: boolean): PhotoRow {
  const name = `IMG_${2041 + index}.jpg`;
  const uploader = uploaderOf(index);
  return {
    id: `p-${index}`,
    name,
    visibility: isPublic ? "public" : "internal",
    takenAt: { kind: "known", at: `2026-12-12T2${index % 4}:04:05Z` },
    uploadedAt: "2026-12-13T10:00:00Z",
    uploadedBy: uploader.kind === "person" ? uploader.name : "Paul Probe",
    uploader,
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
    shownCount: 9,
    groups: [
      {
        id: "internal",
        heading: { kind: "visibility", visibility: "internal" },
        photos: internal,
      },
      {
        id: "public",
        heading: { kind: "visibility", visibility: "public" },
        photos: published,
      },
    ],
    canUpload: true,
  },
  filter: {
    sections: albumFilter(),
    uploaders: [
      { id: "me", uploader: ME },
      { id: "person:Erika Beispiel", uploader: ERIKA },
      { id: "person:Max Muster", uploader: MAX },
    ],
  },
  selection: {
    isActive: false,
    ids: [],
    canMakePublic: false,
    canMakeInternal: false,
    delete: { kind: "available" },
    busy: false,
    canSelectAll: true,
    download: { kind: "available", href: "#zip" },
  },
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
    onBack: fn(),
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
    onUploadPanel: fn(),
    uploadPanel: closedPanel(fn),
    onOpen: fn(),
    onExpand: fn(),
    onSetPhotoVisibility: fn(),
    onClosePanel: fn(),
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
    await expect(canvas.getAllByText("von mir")).toHaveLength(6);
    await expect(canvas.queryAllByText("intern")).toEqual([]);
    await expect(canvas.getAllByText("9 Fotos")).not.toHaveLength(0);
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
      filter: { ...loaded.filter, sections: albumFilter(UPLOADER_IDS, "none") },
      album: {
        ...loaded.album,
        groups: [
          {
            id: "all",
            heading: { kind: "none" },
            photos: [...internal, ...published],
          },
        ],
      } as AlbumState["album"],
    },
  },
});

const everyone = [...internal, ...published];

/** Grouped by who uploaded the photos, the user first. */
export const GroupedByUploader = meta.story({
  args: {
    state: {
      ...loaded,
      filter: {
        ...loaded.filter,
        sections: albumFilter(UPLOADER_IDS, "uploader"),
      },
      album: {
        ...loaded.album,
        groups: loaded.filter.uploaders.map(({ id, uploader }) => ({
          id,
          heading: { kind: "uploader", uploader },
          photos: everyone.filter((entry) => entry.uploader === uploader),
        })),
      } as AlbumState["album"],
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "Von mir (3)" }),
    ).toHaveLength(2);
    await expect(
      canvas.getAllByRole("heading", { name: "Max Muster (4)" }),
    ).toHaveLength(2);
  },
});

/** Filtered to the user's own photos. */
export const OnlyMine = meta.story({
  args: {
    state: {
      ...loaded,
      filter: { ...loaded.filter, sections: albumFilter(["me"]) },
      album: {
        ...loaded.album,
        shownCount: 3,
        groups: [
          {
            id: "internal",
            heading: { kind: "visibility", visibility: "internal" },
            photos: internal.filter((entry) => entry.uploader === ME),
          },
          {
            id: "public",
            heading: { kind: "visibility", visibility: "public" },
            photos: published.filter((entry) => entry.uploader === ME),
          },
        ],
      } as AlbumState["album"],
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("3 von 9 Fotos")).not.toHaveLength(0);
    await expect(
      canvas.getAllByRole("button", {
        name: "Hochgeladen von: Von mir, Hochgeladen von ändern",
      }),
    ).not.toHaveLength(0);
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
      selection: { ...selecting, ids: ["p-0"] },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryAllByRole("button", { name: "Öffentlich machen" }),
    ).toEqual([]);
  },
});

/**
 * An uploader who may delete only their own photos, with photos of others
 * among the selected: deleting is disabled and says why.
 */
export const SelectedWithPhotosOfOthers = meta.story({
  args: {
    state: {
      ...loaded,
      selection: {
        ...selecting,
        ids: ["p-0", "p-1", "p-2", "p-3", "p-6"],
        delete: { kind: "othersSelected", count: 3 },
      },
    },
  },
  play: async ({ canvas }) => {
    const [remove] = canvas.getAllByRole("button", {
      name: "Löschen",
    });
    await expect(remove).toBeDisabled();
    await expect(
      canvas.getAllByText(
        "3 ausgewählte Fotos sind nicht von dir. Löschen kannst du nur deine eigenen.",
      ),
    ).toHaveLength(2);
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

/** Only the user uploaded: the filter offers no choice of person. */
export const OnlyOneUploader = meta.story({
  args: {
    state: {
      ...loaded,
      filter: {
        ...loaded.filter,
        uploaders: [{ id: "me", uploader: ME }],
        sections: [
          multiSection("visibility", ["internal", "public"]),
          singleSection("grouping", ["visibility", "none"]),
        ],
      },
    },
  },
  play: async ({ canvas }) => {
    const [filter] = canvas.getAllByRole("button", { name: /Filter/ });
    await userEvent.click(filter as HTMLElement);
    await userEvent.click(
      await within(
        await screen.findByRole("dialog", { name: "Filter" }),
      ).findByRole("button", { name: /^Sichtbarkeit/ }),
    );
    await expect(
      await screen.findByRole("checkbox", { name: "Intern" }),
    ).toBeChecked();
    await expect(screen.queryAllByText("Hochgeladen von")).toEqual([]);
    await expect(screen.queryAllByText("Nach Person")).toEqual([]);
    await userEvent.keyboard("{Escape}");
  },
});

export const Empty = meta.story({
  args: {
    state: {
      ...loaded,
      album: {
        ...loaded.album,
        photoCount: 0,
        shownCount: 0,
        groups: [
          {
            id: "internal",
            heading: { kind: "visibility", visibility: "internal" },
            photos: [],
          },
          {
            id: "public",
            heading: { kind: "visibility", visibility: "public" },
            photos: [],
          },
        ],
      } as AlbumState["album"],
    },
  },
  play: async ({ canvas }) => {
    for (const button of canvas.getAllByRole("button", { name: "Auswählen" })) {
      await expect(button).toBeDisabled();
    }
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
    await expect(
      canvas.queryAllByRole("button", { name: "Hochladen" }),
    ).toEqual([]);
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
      selection: { ...selecting, ids: ["p-0"], delete: { kind: "hidden" } },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("link", { name: "Herunterladen" }),
    ).toHaveLength(2);
    await expect(canvas.queryAllByRole("button", { name: "Löschen" })).toEqual(
      [],
    );
  },
});

/**
 * A photo open beside the album: its preview, download, and details, the
 * photo ringed in the grid, and the action that makes it public.
 */
export const PhotoInfo = meta.story({
  args: {
    state: {
      ...loaded,
      viewer: {
        kind: "open",
        photo: internal[2] ?? photo(2, false),
        position: 3,
        total: 9,
        isFullScreen: false,
        canChangeVisibility: true,
        busy: false,
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByRole("dialog", { name: "Infos zum Foto" }),
    ).not.toHaveLength(0);
    await expect(
      canvasElement.querySelectorAll('[aria-current="true"]'),
    ).not.toHaveLength(0);
    // The panel of the last theme lies on top.
    const makePublic = body
      .getAllByRole("button", { name: "Öffentlich machen" })
      .at(-1);
    await userEvent.click(makePublic ?? document.body);
    await expect(args.onSetPhotoVisibility).toHaveBeenCalledWith(true);
    const expand = body.getAllByRole("button", { name: "Groß ansehen" }).at(-1);
    await userEvent.click(expand ?? document.body);
    await expect(args.onExpand).toHaveBeenCalled();
  },
});

/** Expanded from the panel: the photo large, over the page. */
export const Viewing = meta.story({
  args: {
    state: {
      ...loaded,
      viewer: {
        kind: "open",
        photo: internal[2] ?? photo(2, false),
        position: 3,
        total: 9,
        isFullScreen: true,
        canChangeVisibility: true,
        busy: false,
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
      },
      dialog: { kind: "confirmDelete", count: 2, state: "enabled" },
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByRole("alertdialog", { name: "2 Fotos löschen?" }),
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
