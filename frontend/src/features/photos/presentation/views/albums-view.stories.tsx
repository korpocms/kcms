import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type AlbumCardRow,
  type AlbumRow,
  type AlbumsState,
  AlbumsView,
  type QuerySection,
} from "./albums-view";
import { storyPicture } from "./picture.stories-data";
import { closedPanel, STORY_SEMESTERS } from "./upload-panel.stories-data";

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

const ALBUMS: readonly AlbumRow[] = [
  {
    kind: "album",
    eventId: "e-1",
    title: "Weihnachtskneipe",
    firstDay: "2026-12-12",
    photoCount: 48,
    highlights: [],
    href: "#e-1",
    coverUrl: storyPicture(0),
  },
  {
    kind: "album",
    eventId: "e-2",
    title: "Stiftungsfest",
    firstDay: "2026-11-20",
    photoCount: 132,
    highlights: [],
    href: "#e-2",
    coverUrl: storyPicture(1),
  },
  {
    kind: "album",
    eventId: "e-3",
    title: "Antrittskneipe",
    firstDay: "2026-10-24",
    photoCount: 1,
    highlights: [],
    href: "#e-3",
    coverUrl: storyPicture(2),
  },
  {
    kind: "album",
    eventId: "e-4",
    title: "Weihnachtskneipe",
    firstDay: "2021-12-11",
    photoCount: 24,
    highlights: [],
    href: "#e-4",
    coverUrl: storyPicture(3),
  },
];

/** The card that leads a semester with its events without photos. */
const ADD: AlbumCardRow = {
  kind: "add",
  id: "add-ws26",
  count: 4,
  onAdd: fn(),
};

/** The same card in an older semester, with one event. */
const ADD_ONE: AlbumCardRow = {
  kind: "add",
  id: "add-ws21",
  count: 1,
  onAdd: fn(),
};

const SEMESTER_IDS = STORY_SEMESTERS.map((semester) => semester.id);

/** The semester section with the chosen IDs, as the query search builds it. */
function semesterSection(selectedIds: readonly string[]): QuerySection {
  return {
    kind: "multi",
    id: "semester",
    selectedIds,
    defaultIds: SEMESTER_IDS,
    options: STORY_SEMESTERS.map((semester) => ({
      id: semester.id,
      label: semester.name,
    })),
    onChange: fn(),
  };
}

const loaded: AlbumsState = {
  list: {
    kind: "loaded",
    canUpload: true,
    groups: [
      {
        id: "ws26",
        heading: { kind: "semester", name: "WS 2026/27" },
        cards: [ADD, ...ALBUMS.slice(0, 3)],
      },
      {
        id: "ss26",
        heading: { kind: "semester", name: "SS 2026" },
        cards: [],
      },
      {
        id: "ws21",
        heading: { kind: "semester", name: "WS 2021/22" },
        cards: [ADD_ONE, ...ALBUMS.slice(3)],
      },
    ],
    count: 4,
    more: "none",
  },
  query: "",
  marks: [],
  problems: [],
  completions: [],
  suggestions: [],
  filter: {
    sections: [semesterSection(SEMESTER_IDS)],
    groupSection: singleSection("group", ["semester", "none"]),
  },
};

const meta = preview.meta({
  title: "Features/Photos/Albums",
  component: AlbumsView,
  parameters: {
    layout: "padded",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    onQueryChange: fn(),
    onQueryCommit: fn(),
    onFilterReset: fn(),
    onLoadMore: fn(),
    onUpload: fn(),
    uploadPanel: closedPanel(fn),
  },
});

/**
 * Grouped by semester, newest first: each semester with events without
 * photos starts with a card that counts them, and a semester without
 * albums says so.
 */
export const Loaded = meta.story({
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "WS 2026/27 (3)" }),
    ).toHaveLength(2);
    await expect(
      canvas.getAllByText("Keine Fotos in diesem Semester."),
    ).toHaveLength(2);
    const [add] = canvas.getAllByRole("button", {
      name: "4 Veranstaltungen ohne Fotos: Fotos hinzufügen",
    });
    await userEvent.click(add);
    await expect(ADD.kind === "add" && ADD.onAdd).toHaveBeenCalled();
    await expect(
      canvas.getAllByRole("button", {
        name: "1 Veranstaltung ohne Fotos: Fotos hinzufügen",
      }),
    ).toHaveLength(2);
    await expect(
      canvas.getAllByRole("link", { name: "Stiftungsfest" }),
    ).toHaveLength(2);
    const [upload] = canvas.getAllByRole("button", { name: "Fotos hochladen" });
    await userEvent.click(upload);
    await expect(args.onUpload).toHaveBeenCalled();
  },
});

/** Read only: no upload. */
export const ReadOnly = meta.story({
  args: {
    state: {
      ...loaded,
      list: { ...loaded.list, canUpload: false } as AlbumsState["list"],
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryAllByRole("button", { name: "Fotos hochladen" }),
    ).toEqual([]);
  },
});

export const Empty = meta.story({
  args: { state: { ...loaded, list: { kind: "empty", canUpload: true } } },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Noch keine Fotos")).toHaveLength(2);
  },
});

export const NoMatch = meta.story({
  args: {
    state: {
      ...loaded,
      query: "Maibowle",
      list: { kind: "noMatch", canUpload: true },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        "Keine Veranstaltung mit Fotos passt zu Suche und Filter.",
      ),
    ).not.toHaveLength(0);
  },
});

/** A search: the matched parts of the titles are emphasised. */
export const Searched = meta.story({
  args: {
    state: {
      ...loaded,
      query: "kneipe",
      list: {
        kind: "loaded",
        canUpload: true,
        groups: [
          {
            id: "all",
            heading: { kind: "none" },
            cards: [
              { ...(ALBUMS[0] as AlbumRow), highlights: [[10, 16]] },
              { ...(ALBUMS[2] as AlbumRow), highlights: [[8, 14]] },
            ],
          },
        ],
        count: 2,
        more: "none",
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("2 Veranstaltungen")).not.toHaveLength(0);
  },
});

/**
 * While older semesters are still to load: placeholders below, and no
 * count yet.
 */
export const LoadingMore = meta.story({
  args: {
    state: {
      ...loaded,
      list: {
        kind: "loaded",
        canUpload: true,
        groups:
          loaded.list.kind === "loaded" ? loaded.list.groups.slice(0, 1) : [],
        count: 3,
        more: "loading",
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByText(/Veranstaltungen$/)).toEqual([]);
  },
});

/** An older semester failed to load: a notice and a button to try again. */
export const MoreFailed = meta.story({
  args: {
    state: {
      ...loaded,
      list: {
        kind: "loaded",
        canUpload: true,
        groups:
          loaded.list.kind === "loaded" ? loaded.list.groups.slice(0, 1) : [],
        count: 3,
        more: "failed",
      },
    },
  },
  play: async ({ args, canvas }) => {
    const [retry] = canvas.getAllByRole("button", { name: "Erneut versuchen" });
    await userEvent.click(retry);
    await expect(args.onLoadMore).toHaveBeenCalled();
  },
});

export const Loading = meta.story({
  args: { state: { ...loaded, list: { kind: "loading" } } },
});

export const Failed = meta.story({
  args: { state: { ...loaded, list: { kind: "failed" } } },
});

/** Not grouped: every album in one grid. */
export const Ungrouped = meta.story({
  args: {
    state: {
      ...loaded,
      list: {
        kind: "loaded",
        canUpload: true,
        groups: [{ id: "all", heading: { kind: "none" }, cards: ALBUMS }],
        count: 4,
        more: "none",
      },
      filter: {
        ...loaded.filter,
        groupSection: singleSection("group", ["semester", "none"], "none"),
      },
    },
  },
});

/** While typing, the search suggests semesters to filter by. */
export const WithSuggestions = meta.story({
  args: {
    state: {
      ...loaded,
      query: "26",
      suggestions: [
        {
          id: "semester-ws26",
          keyword: "semester",
          label: "WS 2026/27",
          onSelect: fn(),
        },
        {
          id: "semester-ss26",
          keyword: "semester",
          label: "SS 2026",
          onSelect: fn(),
        },
      ],
    },
  },
  play: async ({ args, canvas }) => {
    const [search] = canvas.getAllByRole("combobox", {
      name: "Veranstaltung suchen",
    });
    await userEvent.click(search);
    const body = within(search.ownerDocument.body);
    const [option] = await body.findAllByRole("option", {
      name: /SS 2026/,
    });
    await userEvent.click(option);
    await expect(args.state.suggestions[1]?.onSelect).toHaveBeenCalled();
  },
});

/** Filtered to a semester: its tag shows, and the button counts it. */
export const FilteredBySemester = meta.story({
  args: {
    state: {
      ...loaded,
      list: { kind: "noMatch", canUpload: true },
      filter: { ...loaded.filter, sections: [semesterSection(["ws26"])] },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", {
        name: "Semester: WS 2026/27, Semester ändern",
      }),
    ).not.toHaveLength(0);
    await expect(
      canvas.getAllByRole("button", { name: "Filter (1)" }),
    ).not.toHaveLength(0);
  },
});

/** An event without photos, as fotos:nein shows it. */
const MISSING = {
  kind: "missing",
  eventId: "e-5",
  title: "Fuxenstunde",
  firstDay: "2026-12-03",
  highlights: [],
  onAdd: fn(),
} satisfies AlbumCardRow;

/**
 * Filtered by fotos:nein: each event without photos is a card of its
 * own, which opens the upload panel with the event chosen.
 */
export const WithoutPhotos = meta.story({
  args: {
    state: {
      ...loaded,
      query: "fotos:nein",
      list: {
        kind: "loaded",
        canUpload: true,
        groups: [
          {
            id: "ws26",
            heading: { kind: "semester", name: "WS 2026/27" },
            cards: [
              MISSING,
              {
                kind: "missing",
                eventId: "e-6",
                title: "Convent",
                firstDay: "2026-11-05",
                highlights: [],
                onAdd: fn(),
              },
            ],
          },
        ],
        count: 2,
        more: "none",
      },
    },
  },
  play: async ({ canvas }) => {
    const [add] = canvas.getAllByRole("button", { name: /Fuxenstunde/ });
    await userEvent.click(add as HTMLElement);
    await expect(MISSING.onAdd).toHaveBeenCalled();
  },
});
