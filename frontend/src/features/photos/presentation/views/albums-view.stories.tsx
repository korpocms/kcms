import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type AlbumRow,
  type AlbumsState,
  AlbumsView,
  type QuerySection,
} from "./albums-view";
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

/** The event section with the events chosen from the suggestions. */
function eventSection(
  events: readonly { id: string; label: string }[],
): QuerySection {
  return {
    kind: "multi",
    id: "event",
    selectedIds: events.map((event) => event.id),
    defaultIds: [],
    options: events,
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
  marks: [],
  problems: [],
  completions: [],
  suggestions: [],
  filter: {
    sections: [semesterSection(SEMESTER_IDS), eventSection([])],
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
    onQueryCommit: fn(),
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
        {
          id: "semester-ws26",
          label: "WS 2026/27",
          onSelect: fn(),
          about: { kind: "semester" },
        },
        {
          id: "semester-ss26",
          label: "SS 2026",
          onSelect: fn(),
          about: { kind: "semester" },
        },
        {
          id: "event-fuxenstunde",
          label: "Fuxenstunde",
          onSelect: fn(),
          about: { kind: "event", firstDay: "2026-12-03" },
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
    await expect(args.state.suggestions[2]?.onSelect).toHaveBeenCalled();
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
        sections: [
          semesterSection(["ws26"]),
          eventSection([{ id: "fuxenstunde", label: "Fuxenstunde" }]),
        ],
      },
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
