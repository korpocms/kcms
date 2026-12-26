import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type EventChoiceRow,
  type UploadPanelState,
  UploadPanelView,
} from "./upload-panel-view";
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

const choosing: Extract<UploadPanelState, { kind: "open" }> = {
  kind: "open",
  query: "",
  semester: { kind: "known", selectedIds: EVERY, semesters: STORY_SEMESTERS },
  selectedId: "e-1",
  choices: { kind: "loaded", isSuggestion: true, events: EVENTS },
  fileCount: 0,
  isReady: false,
};

const meta = preview.meta({
  title: "Features/Photos/UploadPanel",
  component: UploadPanelView,
  parameters: {
    layout: "padded",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: { ...closedPanel(fn), state: choosing },
});

/**
 * An event chosen but no photos yet, such as when an album opens the
 * panel: "Hochladen" stays disabled.
 */
export const ChoosingAnEvent = meta.story({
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
    await expect(
      body.getAllByRole("button", { name: "Filter" }),
    ).not.toHaveLength(0);
    for (const button of body.getAllByRole("button", { name: "Hochladen" })) {
      await expect(button).toBeDisabled();
    }
  },
});

/** Event and photos chosen: "Hochladen" uploads them. */
export const ReadyToUpload = meta.story({
  args: { state: { ...choosing, fileCount: 12, isReady: true } },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(body.getAllByText("12 Fotos ausgewählt")).not.toHaveLength(0);
    const [upload] = body.getAllByRole("button", { name: "Hochladen" });
    await userEvent.click(upload);
    await expect(args.onSubmit).toHaveBeenCalled();
  },
});

/**
 * Opened with the filters of the page "Fotos": its search and semester,
 * every event of that semester, no suggestion hint.
 */
export const FilteredBySemester = meta.story({
  args: {
    state: {
      ...choosing,
      query: "kneipe",
      semester: { ...choosing.semester, selectedIds: ["ws26"] },
      selectedId: null,
      choices: { kind: "loaded", isSuggestion: false, events: EVENTS },
    } as UploadPanelState,
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.queryAllByText(/Ältere findest du über die Suche/),
    ).toEqual([]);
    await expect(
      body.getAllByRole("button", { name: "Filter (1)" }),
    ).not.toHaveLength(0);
    await expect(
      body.getAllByRole("button", {
        name: "Semester: WS 2026/27, Semester ändern",
      }),
    ).not.toHaveLength(0);
  },
});

/** Without semesters, such as for a user who may not view them. */
export const WithoutSemesters = meta.story({
  args: { state: { ...choosing, semester: { kind: "unknown" } } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(body.queryAllByRole("button", { name: /Filter/ })).toEqual([]);
  },
});

export const ChoosingAnEventFailed = meta.story({
  args: {
    state: { ...choosing, selectedId: null, choices: { kind: "failed" } },
  },
});

/** Closed, the panel shows nothing. */
export const Closed = meta.story({ args: { state: { kind: "closed" } } });
