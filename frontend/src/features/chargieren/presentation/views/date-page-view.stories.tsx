import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import type { DateItem } from "./date-details-view";
import type { DateEditorState, DateForm } from "./date-editor-view";
import { DatePageView } from "./date-page-view";

const stiftungsfest: DateItem = {
  name: "125. Stiftungsfest",
  start: { year: 2027, month: 5, day: 15, weekday: 6, hour: 19, minute: 0 },
  isAllDay: false,
  hostName: "KStV Rheno-Palatia Köln",
  location: "Festsaal am Rheinufer",
  dressCode: "Vollwichs",
  isCancelled: false,
};

const editor: DateEditorState = {
  dialog: { kind: "none" },
  notice: "none",
  saved: { kind: "none" },
  busy: "enabled",
};

const form: DateForm = {
  name: "125. Stiftungsfest",
  hostId: "o-1",
  date: "2027-05-15",
  time: "19:00",
  location: "Festsaal am Rheinufer",
  dressCode: "Vollwichs",
  isCancelled: false,
  nameProblem: "none",
  hostProblem: "none",
  dateProblem: "none",
  timeProblem: "none",
};

const meta = preview.meta({
  title: "Features/Chargieren/DatePage",
  component: DatePageView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: { kind: "loaded", date: stiftungsfest },
    hostMark: { kind: "plain" },
    management: { kind: "none" },
    onBack: fn(),
    onEdit: fn(),
    onDelete: fn(),
    onFormChange: fn(),
    onDialogSubmit: fn(),
    onDialogClose: fn(),
  },
});

/** Who only sees Chargiertermine is offered no change. */
export const Viewer = meta.story({
  play: async ({ canvas, args }) => {
    await expect(
      canvas.getAllByRole("heading", {
        level: 1,
        name: "125. Stiftungsfest",
      })[0],
    ).toBeVisible();
    for (const value of [
      "KStV Rheno-Palatia Köln",
      "Festsaal am Rheinufer",
      "Vollwichs",
    ]) {
      await expect(canvas.getAllByText(value)[0]).toBeVisible();
    }
    // In the header and among the details; the end is not shown.
    await expect(
      canvas.getAllByText("Sa, 15.05.2027, 19 Uhr s.t.").length,
    ).toBeGreaterThanOrEqual(2);
    await expect(
      canvas.queryAllByRole("button", { name: "Bearbeiten" }),
    ).toHaveLength(0);
    await expect(
      canvas.queryAllByRole("button", { name: /^Aktionen/ }),
    ).toHaveLength(0);
    await userEvent.click(
      canvas.getAllByRole("button", { name: "Veranstaltungen" })[0],
    );
    await expect(args.onBack).toHaveBeenCalled();
  },
});

/** Who manages Chargiertermine and may see the register. */
export const Manager = meta.story({
  args: {
    management: { kind: "manage", editor },
    hostMark: {
      kind: "band",
      href: "#rheno-palatia",
      parts: [
        { units: 1, colour: "#d4a017" },
        { units: 9, colour: "#1f4e9c" },
        { units: 9, colour: "#ffffff" },
        { units: 9, colour: "#d4a017" },
      ],
      text: "Blau-Weiß-Gold mit goldener Perkussion",
    },
  },
  play: async ({ canvas, canvasElement, args }) => {
    await userEvent.click(
      canvas.getAllByRole("button", { name: "Bearbeiten" })[0],
    );
    await expect(args.onEdit).toHaveBeenCalledTimes(1);
    await userEvent.click(
      canvas.getAllByRole("button", {
        name: "Aktionen für 125. Stiftungsfest",
      })[0],
    );
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await page.findByRole("menuitem", { name: "Löschen" }),
    );
    await expect(args.onDelete).toHaveBeenCalledTimes(1);
  },
});

export const Cancelled = meta.story({
  args: {
    state: { kind: "loaded", date: { ...stiftungsfest, isCancelled: true } },
    management: { kind: "manage", editor },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("abgesagt")[0]).toBeVisible();
    await expect(
      canvas.getAllByText(
        "Abgesagt. Der Termin und seine Chargenabordnung bleiben sichtbar.",
      )[0],
    ).toBeVisible();
  },
});

/** A date such as the KV-VV has no host, and here no time or place yet. */
export const WithoutHost = meta.story({
  args: {
    state: {
      kind: "loaded",
      date: {
        ...stiftungsfest,
        name: "KV-VV",
        isAllDay: true,
        hostName: "",
        location: "",
        dressCode: "",
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Sa, 15.05.2027, ganztägig")[0],
    ).toBeVisible();
    for (const label of ["Gastgeber", "Ort", "Dresscode"]) {
      await expect(canvas.queryAllByText(label)).toHaveLength(0);
    }
  },
});

export const Loading = meta.story({
  args: { state: { kind: "loading" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { level: 1, name: "Wird geladen …" })[0],
    ).toBeVisible();
  },
});

export const Failed = meta.story({
  args: { state: { kind: "failed" } },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("alert")[0]).toHaveTextContent(
      "Die Daten konnten nicht geladen werden.",
    );
  },
});

export const EditDialog = meta.story({
  parameters: { overlay: true },
  args: {
    management: {
      kind: "manage",
      editor: {
        ...editor,
        dialog: {
          kind: "edit",
          form,
          choices: {
            kind: "loaded",
            hosts: [{ id: "o-1", name: "KStV Rheno-Palatia Köln" }],
          },
        },
      },
    },
  },
  play: async ({ canvasElement, args }) => {
    const page = within(canvasElement.ownerDocument.body);
    const [save] = page.getAllByRole("button", { name: "Speichern" });
    await userEvent.click(save);
    await expect(args.onDialogSubmit).toHaveBeenCalledTimes(1);
  },
});

export const DeleteDialog = meta.story({
  parameters: { overlay: true },
  args: {
    management: {
      kind: "manage",
      editor: {
        ...editor,
        dialog: { kind: "delete", name: "125. Stiftungsfest" },
      },
    },
  },
  play: async ({ canvasElement, args }) => {
    const page = within(canvasElement.ownerDocument.body);
    const [dialog] = page.getAllByRole("alertdialog", {
      name: "Chargiertermin löschen?",
    });
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Löschen" }),
    );
    await expect(args.onDialogSubmit).toHaveBeenCalledTimes(1);
  },
});

export const DeleteFailed = meta.story({
  args: {
    management: { kind: "manage", editor: { ...editor, notice: "failed" } },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("alert")[0]).toHaveTextContent(
      "Das hat gerade nicht geklappt.",
    );
  },
});
