import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { type AlbumsState, AlbumsView } from "./albums-view";
import { storyPicture } from "./picture.stories-data";

const loaded: AlbumsState = {
  list: {
    kind: "loaded",
    canUpload: true,
    albums: [
      {
        eventId: "e-1",
        title: "Weihnachtskneipe",
        firstDay: "2026-12-12",
        photoCount: 48,
        href: "#e-1",
        coverUrl: storyPicture(0),
      },
      {
        eventId: "e-2",
        title: "Stiftungsfest",
        firstDay: "2026-11-20",
        photoCount: 132,
        href: "#e-2",
        coverUrl: storyPicture(1),
      },
      {
        eventId: "e-3",
        title: "Antrittskneipe",
        firstDay: "2026-10-24",
        photoCount: 1,
        href: "#e-3",
        coverUrl: storyPicture(2),
      },
      {
        eventId: "e-4",
        title: "Weihnachtskneipe",
        firstDay: "2021-12-11",
        photoCount: 24,
        href: "#e-4",
        coverUrl: storyPicture(3),
      },
    ],
  },
  query: "",
  picker: { kind: "closed" },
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
    onUpload: fn(),
    onPickerQueryChange: fn(),
    onPickerSelect: fn(),
    onPickerFiles: fn(),
    onPickerClose: fn(),
  },
});

export const Loaded = meta.story({
  play: async ({ args, canvas }) => {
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
});

export const Loading = meta.story({
  args: { state: { ...loaded, list: { kind: "loading" } } },
});

export const Failed = meta.story({
  args: { state: { ...loaded, list: { kind: "failed" } } },
});

/** The dialog that asks for the event before photos are chosen. */
export const ChoosingAnEvent = meta.story({
  args: {
    state: {
      ...loaded,
      picker: {
        kind: "open",
        query: "",
        selectedId: "e-1",
        choices: {
          kind: "loaded",
          isSuggestion: true,
          events: [
            {
              eventId: "e-1",
              title: "Weihnachtskneipe",
              firstDay: "2026-12-12",
              photoCount: 48,
            },
            {
              eventId: "e-5",
              title: "Fuxenstunde",
              firstDay: "2026-12-03",
              photoCount: 0,
            },
            {
              eventId: "e-2",
              title: "Stiftungsfest",
              firstDay: "2026-11-20",
              photoCount: 132,
            },
          ],
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    for (const option of body.getAllByRole("radio", {
      name: /Weihnachtskneipe/,
    })) {
      await expect(option).toBeChecked();
    }
    await expect(
      body.getAllByText("12. Dezember 2026 · 48 Fotos"),
    ).not.toHaveLength(0);
  },
});

export const ChoosingAnEventFailed = meta.story({
  args: {
    state: {
      ...loaded,
      picker: {
        kind: "open",
        query: "",
        selectedId: null,
        choices: { kind: "failed" },
      },
    },
  },
});
