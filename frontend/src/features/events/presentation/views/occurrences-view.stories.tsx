import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type OccurrenceItem,
  type OccurrencesState,
  OccurrencesView,
} from "./occurrences-view";
import type { EventForm } from "./events-view";

const stammtisch: OccurrenceItem = {
  id: "ev-1|2026-12-08",
  href: "/app/events/2026-12-08-stammtisch",
  slug: "2026-12-08-stammtisch",
  onOpen: fn(),
  title: "Stammtisch",
  start: { year: 2026, month: 12, day: 8, weekday: 2, hour: 20, minute: 0 },
  end: { year: 2026, month: 12, day: 8, weekday: 2, hour: 23, minute: 0 },
  isAllDay: false,
  locationName: "Zum Löwen",
  dressCode: "",
  visibility: "internal",
  isCancelled: false,
  isPast: true,
  abbreviation: "io",
};

const vortrag: OccurrenceItem = {
  ...stammtisch,
  id: "ev-2|2026-12-25",
  href: "/app/events/2026-12-25-vortrag",
  slug: "2026-12-25-vortrag",
  onOpen: fn(),
  title: "Vortrag: Geschichte der Verbindung",
  start: { year: 2026, month: 12, day: 25, weekday: 5, hour: 19, minute: 30 },
  end: { year: 2026, month: 12, day: 25, weekday: 5, hour: 21, minute: 30 },
  locationName: "Bibliothek",
  dressCode: "Zivil",
  visibility: "public",
  isPast: false,
  abbreviation: "o",
};

const convent: OccurrenceItem = {
  ...stammtisch,
  id: "ev-3|2026-12-27",
  href: "/app/events/2026-12-27-convent",
  slug: "2026-12-27-convent",
  onOpen: fn(),
  title: "Convent",
  start: { year: 2026, month: 12, day: 27, weekday: 0, hour: 20, minute: 0 },
  end: { year: 2026, month: 12, day: 27, weekday: 0, hour: 23, minute: 0 },
  locationName: "Conventsraum",
  isCancelled: true,
  isPast: false,
  abbreviation: "ho",
};

const state: OccurrencesState = {
  view: "list",
  months: [
    {
      key: "2026-12",
      year: 2026,
      month: 12,
      content: {
        kind: "loaded",
        days: [
          { date: "2026-12-08", occurrences: [stammtisch] },
          { date: "2026-12-25", occurrences: [vortrag] },
          { date: "2026-12-27", occurrences: [convent] },
        ],
        marker: { kind: "today", index: 1 },
      },
    },
    {
      key: "2027-01",
      year: 2027,
      month: 1,
      content: { kind: "loaded", days: [], marker: { kind: "none" } },
    },
    { key: "2027-02", year: 2027, month: 2, content: { kind: "loading" } },
  ],
  today: {
    date: "2026-12-22",
    clock: { year: 2026, month: 12, day: 22, weekday: 2, hour: 12, minute: 0 },
  },
  canSeeInternal: true,
  canManage: false,
  editor: {
    dialog: { kind: "none" },
    notice: "none",
    toast: { kind: "none" },
    busy: "enabled",
  },
  currentYear: 2026,
  currentMonth: 12,
  scrollTo: { key: "2026-12", count: 1 },
  panel: { kind: "closed" },
  semester: { kind: "known", name: "WS 2026/27" },
};

const form: EventForm = {
  title: "Stammtisch",
  isAllDay: false,
  isUntilEndOfDay: false,
  startsAt: "2027-01-20T18:30:00Z",
  endsAt: "2027-01-20T21:00:00Z",
  startsOn: "2027-01-20",
  endsOn: "2027-01-20",
  timeZone: "Europe/Berlin",
  locationName: "Zum Goldenen Hirsch",
  dressCode: "",
  address: "Marktplatz 3, 69117 Heidelberg",
  description: "",
  obligationId: "o-1",
  visibility: "internal",
  isCancelled: false,
  titleProblem: "none",
  startProblem: "none",
  endProblem: "none",
};

const meta = preview.meta({
  title: "Features/Events/Occurrences",
  component: OccurrencesView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state,
    onViewChange: fn(),
    onReachStart: fn(),
    onReachEnd: fn(),
    onPickMonth: fn(),
    onToday: fn(),
    onMonthInView: fn(),
    onClosePanel: fn(),
    onOpenPage: fn(),
    onCreate: fn(),
    onEdit: fn(),
    onDuplicate: fn(),
    onDelete: fn(),
    onFormChange: fn(),
    onVisibilityChange: fn(),
    onDialogSubmit: fn(),
    onDialogClose: fn(),
  },
});

export const List = meta.story({
  play: async ({ args, canvas }) => {
    await expect(canvas.getAllByText("Heute · Di, 22.12.")[0]).toBeVisible();
    await expect(
      canvas.getAllByText("Keine Veranstaltungen.")[0],
    ).toBeVisible();
    const [convent] = canvas.getAllByRole("link", { name: "Convent" });
    await expect(convent).toHaveStyle({ textDecorationLine: "line-through" });
    await expect(
      canvas.getAllByText("19:30 Uhr bis 21:30 Uhr · Bibliothek")[0],
    ).toBeVisible();
    const [today] = canvas.getAllByRole("button", { name: "Heute" });
    await userEvent.click(today);
    await expect(args.onToday).toHaveBeenCalledTimes(1);
    await expect(
      canvas.getAllByText("WS 2026/27 · Dezember 2026")[0],
    ).toBeVisible();
    const [calendar] = canvas.getAllByRole("radio", { name: "Kalender" });
    await userEvent.click(calendar);
    await expect(args.onViewChange).toHaveBeenCalledWith("calendar");
  },
});

export const Calendar = meta.story({
  args: { state: { ...state, view: "calendar" } },
  play: async ({ canvas }) => {
    const [chip] = canvas.getAllByRole("link", {
      name: /^Vortrag: Geschichte der Verbindung 19:30/,
    });
    await expect(chip).toHaveAttribute(
      "href",
      "/app/events/2026-12-25-vortrag",
    );
    await userEvent.click(chip);
    await expect(vortrag.onOpen).toHaveBeenCalled();
  },
});

export const WithEventPanel = meta.story({
  args: {
    state: {
      ...state,
      view: "calendar",
      panel: {
        kind: "open",
        href: "/app/events/2026-12-25-vortrag",
        page: { kind: "loading" },
        management: { kind: "none" },
      },
    },
  },
  play: async ({ canvasElement, args }) => {
    const page = topmost(canvasElement);
    const [open] = page.getAllByRole("button", { name: "Seite öffnen" });
    await userEvent.click(open);
    await expect(args.onOpenPage).toHaveBeenCalled();
    const [close] = page.getAllByRole("button", { name: "Schließen" });
    await userEvent.click(close);
    await expect(args.onClosePanel).toHaveBeenCalled();
  },
});

export const Guest = meta.story({
  args: {
    state: {
      ...state,
      canSeeInternal: false,
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByText("Intern")).toHaveLength(0);
  },
});

export const Failed = meta.story({
  args: {
    state: {
      ...state,
      months: [
        { key: "2026-12", year: 2026, month: 12, content: { kind: "failed" } },
      ],
    },
  },
});

export const Manager = meta.story({
  args: { state: { ...state, canManage: true } },
  play: async ({ args, canvas }) => {
    const [create] = canvas.getAllByRole("button", { name: "Neuer Termin" });
    await userEvent.click(create);
    await expect(args.onCreate).toHaveBeenCalledTimes(1);
  },
});

const further = {
  create: { label: "Neuer Chargiertermin", onPress: fn() },
};

/** Further dates stand behind the button for a new event. */
export const ManagerWithFurtherDates = meta.story({
  args: { state: { ...state, canManage: true }, further },
  play: async ({ args, canvas, canvasElement }) => {
    const [create] = canvas.getAllByRole("button", { name: "Neuer Termin" });
    await userEvent.click(create);
    await expect(args.onCreate).toHaveBeenCalledTimes(1);
    const [menu] = canvas.getAllByRole("button", {
      name: "Weitere Termine anlegen",
    });
    await userEvent.click(menu);
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await page.findByRole("menuitem", { name: "Neuer Chargiertermin" }),
    );
    await expect(further.create.onPress).toHaveBeenCalled();
  },
});

/** Who manages only the further dates gets a plain button for them. */
export const FurtherDatesOnly = meta.story({
  args: { further },
  play: async ({ canvas }) => {
    const [create] = canvas.getAllByRole("button", {
      name: "Neuer Chargiertermin",
    });
    await userEvent.click(create);
    await expect(further.create.onPress).toHaveBeenCalled();
    await expect(
      canvas.queryAllByRole("button", { name: "Neuer Termin" }),
    ).toHaveLength(0);
  },
});

export const ManagerPanel = meta.story({
  args: {
    state: {
      ...state,
      canManage: true,
      panel: {
        kind: "open",
        href: "/app/events/2026-12-08-stammtisch",
        page: {
          kind: "loaded",
          event: {
            title: "Stammtisch",
            start: {
              year: 2026,
              month: 12,
              day: 8,
              weekday: 2,
              hour: 20,
              minute: 0,
            },
            end: {
              year: 2026,
              month: 12,
              day: 8,
              weekday: 2,
              hour: 23,
              minute: 0,
            },
            isAllDay: false,
            locationName: "Zum Löwen",
            place: { kind: "house" },
            dressCode: "",
            description: "",
            visibility: "internal",
            isCancelled: false,
            obligation: "inoffiziell (io)",
          },
        },
        management: {
          kind: "manage",
          event: { title: "Stammtisch" },
        },
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const page = topmost(canvasElement);
    const [edit] = page.getAllByRole("button", { name: "Bearbeiten" });
    await userEvent.click(edit);
    await expect(args.onEdit).toHaveBeenCalledTimes(1);
    const [actions] = page.getAllByRole("button", {
      name: "Aktionen für Stammtisch",
    });
    await userEvent.click(actions);
    const menu = await within(canvasElement.ownerDocument.body).findByRole(
      "menu",
      { name: "Aktionen für Stammtisch" },
    );
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Löschen" }),
    );
    await expect(args.onDelete).toHaveBeenCalledTimes(1);
  },
});

export const ManagerCalendar = meta.story({
  args: {
    state: { ...state, view: "calendar", canManage: true, onDayOpen: fn() },
  },
  play: async ({ args, canvas }) => {
    const [month] = canvas.getAllByRole("list", { name: "Dezember 2026" });
    const day = within(month).getByText("15").closest("li");
    await userEvent.click(day ?? month);
    await expect(args.state.onDayOpen).toHaveBeenCalledWith("2026-12-15");
    const [entry] = within(month).getAllByRole("link");
    await userEvent.click(entry);
    await expect(args.state.onDayOpen).toHaveBeenCalledTimes(1);
  },
});

export const CreateDialog = meta.story({
  args: {
    state: {
      ...state,
      canManage: true,
      editor: {
        ...state.editor,
        dialog: {
          kind: "create",
          form: { ...form, title: "", isUntilEndOfDay: true },
          obligationOptions: [{ value: "o-1", label: "offiziell (o)" }],
        },
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const page = topmost(canvasElement);
    const [untilEnd] = page.getAllByRole("checkbox", { name: "Bis Tagesende" });
    await expect(untilEnd).toBeChecked();
    await expect(page.queryAllByRole("group", { name: "Ende" })).toHaveLength(
      0,
    );
    const [create] = page.getAllByRole("button", { name: "Erstellen" });
    await userEvent.click(create);
    await expect(args.onDialogSubmit).toHaveBeenCalled();
  },
});

export const Visitor = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.queryAllByRole("button", { name: "Neuer Termin" }),
    ).toHaveLength(0);
  },
});

export const EditDialog = meta.story({
  args: {
    state: {
      ...state,
      canManage: true,
      editor: {
        ...state.editor,
        dialog: {
          kind: "edit",
          form,
          obligationOptions: [{ value: "o-1", label: "offiziell (o)" }],
        },
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const page = topmost(canvasElement);
    const [title] = page.getAllByRole("textbox", { name: "Titel" });
    await expect(title).toHaveValue("Stammtisch");
    const [save] = page.getAllByRole("button", { name: "Speichern" });
    await userEvent.click(save);
    await expect(args.onDialogSubmit).toHaveBeenCalled();
  },
});

/**
 * Each theme opens its own panel or dialog outside the story canvas; only
 * the one opened last takes input.
 */
function topmost(canvasElement: HTMLElement): ReturnType<typeof within> {
  const body = canvasElement.ownerDocument.body;
  return within(within(body).queryAllByRole("dialog").at(-1) ?? body);
}
