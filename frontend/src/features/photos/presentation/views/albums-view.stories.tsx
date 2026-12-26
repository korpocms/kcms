import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { type AlbumRow, type AlbumsState, AlbumsView } from "./albums-view";
import { storyPicture } from "./picture.stories-data";
import { closedPanel, STORY_SEMESTERS } from "./upload-panel.stories-data";

const ALBUMS: readonly AlbumRow[] = [
  {
    eventId: "e-1",
    title: "Weihnachtskneipe",
    firstDay: "2026-12-12",
    photoCount: 48,
    highlights: [],
    href: "#e-1",
    coverUrl: storyPicture(0),
  },
  {
    eventId: "e-2",
    title: "Stiftungsfest",
    firstDay: "2026-11-20",
    photoCount: 132,
    highlights: [],
    href: "#e-2",
    coverUrl: storyPicture(1),
  },
  {
    eventId: "e-3",
    title: "Antrittskneipe",
    firstDay: "2026-10-24",
    photoCount: 1,
    highlights: [],
    href: "#e-3",
    coverUrl: storyPicture(2),
  },
  {
    eventId: "e-4",
    title: "Weihnachtskneipe",
    firstDay: "2021-12-11",
    photoCount: 24,
    highlights: [],
    href: "#e-4",
    coverUrl: storyPicture(3),
  },
];

const loaded: AlbumsState = {
  list: {
    kind: "loaded",
    canUpload: true,
    groups: [
      {
        id: "ws26",
        heading: { kind: "semester", name: "WS 2026/27" },
        albums: ALBUMS.slice(0, 3),
      },
      {
        id: "ws21",
        heading: { kind: "semester", name: "WS 2021/22" },
        albums: ALBUMS.slice(3),
      },
    ],
  },
  query: "",
  suggestions: [],
  filter: {
    semester: {
      kind: "known",
      selectedIds: STORY_SEMESTERS.map((semester) => semester.id),
      semesters: STORY_SEMESTERS,
    },
    events: [],
    grouping: "semester",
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
    onSuggestion: fn(),
    onSemesterFilter: fn(),
    onEventFilter: fn(),
    onGrouping: fn(),
    onFilterReset: fn(),
    onUpload: fn(),
    uploadPanel: closedPanel(fn),
  },
});

/** Grouped by semester, newest first. */
export const Loaded = meta.story({
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "WS 2026/27 (3)" }),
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
            albums: [
              { ...(ALBUMS[0] as AlbumRow), highlights: [[10, 16]] },
              { ...(ALBUMS[2] as AlbumRow), highlights: [[8, 14]] },
            ],
          },
        ],
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("2 Veranstaltungen")).not.toHaveLength(0);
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
        groups: [{ id: "all", heading: { kind: "none" }, albums: ALBUMS }],
      },
      filter: { ...loaded.filter, grouping: "none" },
    },
  },
});

/**
 * While typing, the search suggests semesters and events, also events
 * without photos yet, to filter by.
 */
export const WithSuggestions = meta.story({
  args: {
    state: {
      ...loaded,
      query: "26",
      suggestions: [
        { kind: "semester", id: "ws26", label: "WS 2026/27" },
        { kind: "semester", id: "ss26", label: "SS 2026" },
        {
          kind: "event",
          id: "e-5",
          label: "Fuxenstunde",
          firstDay: "2026-12-03",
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
      name: /Fuxenstunde/,
    });
    await userEvent.click(option);
    await expect(args.onSuggestion).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "event", id: "e-5" }),
    );
  },
});

/** Filtered to a semester and an event chosen from the suggestions. */
export const FilteredBySemesterAndEvent = meta.story({
  args: {
    state: {
      ...loaded,
      list: { kind: "noMatch", canUpload: true },
      filter: {
        ...loaded.filter,
        semester: { ...loaded.filter.semester, selectedIds: ["ws26"] },
        events: [{ eventId: "e-5", title: "Fuxenstunde" }],
      } as AlbumsState["filter"],
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", {
        name: "Veranstaltung: Fuxenstunde, Veranstaltung ändern",
      }),
    ).not.toHaveLength(0);
    await expect(
      canvas.getAllByRole("button", { name: "Filter (2)" }),
    ).not.toHaveLength(0);
  },
});
