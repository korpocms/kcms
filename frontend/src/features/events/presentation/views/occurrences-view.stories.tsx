import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type OccurrenceItem,
  type OccurrencesState,
  OccurrencesView,
} from "./occurrences-view";

const stammtisch: OccurrenceItem = {
  id: "ev-1|2026-12-08",
  href: "/app/events/2026-12-08-stammtisch",
  slug: "2026-12-08-stammtisch",
  onOpen: fn(),
  title: "Stammtisch",
  startsAt: "2026-12-08T19:00:00Z",
  endsAt: "2026-12-08T22:00:00Z",
  timeZone: "Europe/Berlin",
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
  startsAt: "2026-12-25T18:30:00Z",
  endsAt: "2026-12-25T20:30:00Z",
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
  startsAt: "2026-12-27T19:00:00Z",
  endsAt: "2026-12-27T22:00:00Z",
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
    now: "2026-12-22T11:00:00Z",
    timeZone: "Europe/Berlin",
  },
  canSeeInternal: true,
  abbreviations: ["io", "o", "ho"],
  currentYear: 2026,
  currentMonth: 12,
  scrollTo: { key: "2026-12", count: 1 },
  panel: { kind: "closed" },
  semester: { kind: "known", name: "WS 2026/27" },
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
    await expect(canvas.getAllByText("WS 2026/27")[0]).toBeVisible();
    const [calendar] = canvas.getAllByRole("radio", { name: "Kalender" });
    await userEvent.click(calendar);
    await expect(args.onViewChange).toHaveBeenCalledWith("calendar");
  },
});

export const Calendar = meta.story({
  args: { state: { ...state, view: "calendar" } },
  play: async ({ canvas }) => {
    const [chip] = canvas.getAllByRole("link", {
      name: "19:30 Vortrag: Geschichte der Verbindung",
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
      },
    },
  },
  play: async ({ canvasElement, args }) => {
    const page = within(canvasElement.ownerDocument.body);
    const [open] = page.getAllByRole("link", { name: "Seite öffnen" });
    await expect(open).toHaveAttribute(
      "href",
      "/app/events/2026-12-25-vortrag",
    );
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
      abbreviations: [],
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
