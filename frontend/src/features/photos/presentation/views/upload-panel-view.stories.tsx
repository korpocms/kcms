import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type EventChoiceRow,
  EmbeddedUploadPanelView,
  type UploadPanelState,
  UploadPanelView,
} from "./upload-panel-view";
import { storyPicture } from "./picture.stories-data";
import { closedPanel, STORY_SEMESTERS } from "./upload-panel.stories-data";

const EVENTS: readonly EventChoiceRow[] = [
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
];

const EVERY = STORY_SEMESTERS.map((semester) => semester.id);

const form: Extract<UploadPanelState, { kind: "open" }> = {
  kind: "open",
  query: "",
  semester: {
    kind: "known",
    selectedIds: EVERY,
    isSet: false,
    semesters: STORY_SEMESTERS,
  },
  photos: { selectedIds: ["yes", "no"], isSet: false },
  selectedId: "e-1",
  selected: { kind: "chosen", event: EVENTS[0] as EventChoiceRow },
  isChoosing: false,
  choices: { kind: "loaded", isSuggestion: true, events: EVENTS },
  fileCount: 0,
  previews: [],
  isReady: false,
};

const choosing = { ...form, isChoosing: true };

const meta = preview.meta({
  title: "Features/Photos/UploadPanel",
  component: UploadPanelView,
  parameters: {
    layout: "padded",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: { ...closedPanel(fn), state: form },
});

/**
 * An event chosen but no photos yet, such as when an album opens the
 * panel: the event as a card with "Ändern", "Hochladen" disabled.
 */
export const EventChosen = meta.story({
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(body.getAllByText("Weihnachtskneipe")).not.toHaveLength(0);
    await expect(body.queryAllByRole("radio")).toEqual([]);
    for (const button of body.getAllByRole("button", { name: "Hochladen" })) {
      await expect(button).toBeDisabled();
    }
    for (const change of body.getAllByRole("button", { name: /Ändern/ })) {
      await userEvent.click(change);
    }
    await expect(args.onChoose).toHaveBeenCalled();
  },
});

/**
 * Event and photos chosen: the photos show as previews, each with an ×,
 * and "Hochladen" uploads them.
 */
export const ReadyToUpload = meta.story({
  args: {
    state: {
      ...form,
      fileCount: 3,
      previews: [0, 1, 2].map((index) => ({
        id: `p-${index}`,
        src: storyPicture(index),
        name: `IMG_30${10 + index}.jpg`,
      })),
      isReady: true,
    },
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(body.getAllByText("3 Fotos ausgewählt")).not.toHaveLength(0);
    for (const remove of body.getAllByRole("button", {
      name: "IMG_3011.jpg entfernen",
    })) {
      await userEvent.click(remove);
    }
    await expect(args.onRemoveFile).toHaveBeenCalledWith("p-1");
    const [upload] = body.getAllByRole("button", { name: "Hochladen" });
    await userEvent.click(upload);
    await expect(args.onSubmit).toHaveBeenCalled();
  },
});

/** No event yet: a button leads to the choice. */
export const NoEventYet = meta.story({
  args: {
    state: { ...form, selectedId: undefined, selected: { kind: "none" } },
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    for (const choose of body.getAllByRole("button", {
      name: "Veranstaltung wählen",
    })) {
      await userEvent.click(choose);
    }
    await expect(args.onChoose).toHaveBeenCalled();
  },
});

/**
 * The choice as a second panel on top: the search, the latest events, a
 * press chooses one; its × closes only the choice.
 */
export const ChoosingAnEvent = meta.story({
  args: { state: choosing },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText("Die letzten Veranstaltungen"),
    ).not.toHaveLength(0);
    for (const event of body.getAllByText("Fuxenstunde")) {
      await userEvent.click(event);
    }
    await expect(args.onSelect).toHaveBeenCalledWith("e-5");
    await expect(body.queryAllByRole("button", { name: "Zurück" })).toEqual([]);
    for (const close of body.getAllByRole("button", { name: "Schließen" })) {
      await userEvent.click(close);
    }
    await expect(args.onChooseCancel).toHaveBeenCalled();
  },
});

/**
 * Opened with the filters of the page "Fotos": its search and semester,
 * every event of that semester.
 */
export const FilteredBySemester = meta.story({
  args: {
    state: {
      ...choosing,
      query: "kneipe",
      semester: { ...choosing.semester, selectedIds: ["ws26"] },
      selectedId: undefined,
      selected: { kind: "none" },
      choices: { kind: "loaded", isSuggestion: false, events: EVENTS },
    } as UploadPanelState,
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText("Gefundene Veranstaltungen"),
    ).not.toHaveLength(0);
    await expect(
      body.getAllByRole("button", {
        name: "Semester: WS 2026/27, Semester ändern",
      }),
    ).not.toHaveLength(0);
  },
});

/**
 * Without semesters, such as for a user who may not view them: the
 * filter offers only with and without photos.
 */
export const WithoutSemesters = meta.story({
  args: { state: { ...choosing, semester: { kind: "unknown" } } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.queryAllByRole("button", { name: /^Filter/ }),
    ).not.toHaveLength(0);
  },
});

/**
 * Opened from the card of events without photos: the filter chooses
 * them, and its button counts it.
 */
export const WithoutPhotosChosen = meta.story({
  args: {
    state: {
      ...choosing,
      photos: { selectedIds: ["no"], isSet: true },
      choices: {
        kind: "loaded",
        isSuggestion: false,
        events: EVENTS.filter((event) => event.photoCount === 0),
      },
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(body.getAllByText("Fuxenstunde")).not.toHaveLength(0);
    await expect(body.queryAllByText("Stiftungsfest")).toEqual([]);
  },
});

export const ChoosingAnEventFailed = meta.story({
  args: {
    state: {
      ...choosing,
      selectedId: undefined,
      selected: { kind: "none" },
      choices: { kind: "failed" },
    },
  },
});

/** Closed, the panel shows nothing. */
export const Closed = meta.story({ args: { state: { kind: "closed" } } });

/** On another feature's screen, such as the start page, the same panel. */
export const Embedded = meta.story({
  render: (args) => <EmbeddedUploadPanelView {...args} />,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(body.getAllByText("Weihnachtskneipe")).not.toHaveLength(0);
  },
});
