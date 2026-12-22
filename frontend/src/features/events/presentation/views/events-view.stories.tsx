import { expect, fn, screen, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type EventForm,
  type EventItem,
  type EventsState,
  EventsView,
} from "./events-view";

const kneipe: EventItem = {
  id: "ev-1",
  title: "Weihnachtskneipe",
  startsAt: "2027-01-16T19:15:00Z",
  endsAt: "2027-01-17T01:00:00Z",
  timeZone: "Europe/Berlin",
  isAllDay: false,
  locationName: "Kneipsaal",
  place: { kind: "house" },
  dressCode: "Vollcouleur",
  description: "Traditionelle Kneipe zum Jahresende.",
  obligation: { displayName: "hochoffiziell", abbreviation: "ho" },
  visibility: "internal",
  isCancelled: false,
  pageHref: "/app/events/2027-01-16-weihnachtskneipe",
  repetition: { kind: "none" },
  skipped: { kind: "none" },
  cancelled: { kind: "none" },
};

const stammtisch: EventItem = {
  ...kneipe,
  id: "ev-2",
  title: "Stammtisch",
  startsAt: "2027-01-20T18:30:00Z",
  endsAt: "2027-01-20T21:00:00Z",
  locationName: "Zum Goldenen Hirsch",
  place: { kind: "address", address: "Marktplatz 3, 69117 Heidelberg" },
  dressCode: "",
  description: "",
  obligation: { displayName: "inoffiziell", abbreviation: "io" },
  repetition: {
    kind: "repeats",
    frequency: "weekly",
    interval: 1,
    until: "2027-03-31",
  },
  skipped: { kind: "dates", dates: ["2027-02-10"] },
};

const vortrag: EventItem = {
  ...kneipe,
  id: "ev-3",
  title: "Vortrag: Geschichte des Hauses",
  startsAt: "2027-02-03T19:00:00Z",
  endsAt: "2027-02-03T21:00:00Z",
  locationName: "Bibliothek",
  dressCode: "Zivil",
  obligation: { displayName: "offiziell", abbreviation: "o" },
  visibility: "public",
  isCancelled: true,
};

const loaded: EventsState = {
  list: {
    months: [
      {
        key: "2027-01",
        year: 2027,
        month: 1,
        content: { kind: "loaded", events: [kneipe, stammtisch] },
      },
      {
        key: "2027-02",
        year: 2027,
        month: 2,
        content: { kind: "loaded", events: [vortrag] },
      },
      {
        key: "2027-03",
        year: 2027,
        month: 3,
        content: { kind: "loaded", events: [] },
      },
    ],
    isEndless: true,
    scrollTo: { key: "2027-01", count: 1 },
  },
  search: "",
  selectedId: undefined,
  detail: { kind: "none" },
  dialog: { kind: "none" },
  notice: "none",
  toast: { kind: "none" },
  busy: "enabled",
};

const form: EventForm = {
  title: "Weihnachtskneipe",
  isAllDay: false,
  startsAt: "2027-01-16T19:15:00.000Z",
  endsAt: "2027-01-17T01:00:00.000Z",
  startsOn: "2027-01-16",
  endsOn: "2027-01-17",
  timeZone: "Europe/Berlin",
  locationName: "Kneipsaal",
  dressCode: "Vollcouleur",
  address: "",
  description: "Traditionelle Kneipe zum Jahresende.",
  obligationId: "ob-3",
  visibility: "internal",
  isCancelled: false,
  repetition: { kind: "none" },
  titleProblem: "none",
  startProblem: "none",
  endProblem: "none",
  intervalProblem: "none",
  untilProblem: "none",
};

const obligationOptions = [
  { value: "ob-1", label: "inoffiziell (io)" },
  { value: "ob-2", label: "offiziell (o)" },
  { value: "ob-3", label: "hochoffiziell (ho)" },
];

const meta = preview.meta({
  title: "Features/Events/Events",
  component: EventsView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    onSelect: fn(),
    onDeselect: fn(),
    onReachStart: fn(),
    onReachEnd: fn(),
    onSearchChange: fn(),
    onCreate: fn(),
    onEdit: fn(),
    onDuplicate: fn(),
    onDelete: fn(),
    onSkip: fn(),
    onUnskip: fn(),
    onCancelDate: fn(),
    onUncancel: fn(),
    onFormChange: fn(),
    onVisibilityChange: fn(),
    onFrequencyChange: fn(),
    onDialogDateChange: fn(),
    onDialogSubmit: fn(),
    onDialogClose: fn(),
  },
});

export const NothingSelected = meta.story({
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "Januar 2027" })[0],
    ).toBeVisible();
    const [row] = canvas.getAllByRole("button", { name: /Weihnachtskneipe/ });
    await expect(row).toHaveTextContent("Sa, 16.01. · 20 c.t. · Kneipsaal");
    await userEvent.click(row);
    await expect(args.onSelect).toHaveBeenCalledWith("ev-1");
    const [search] = canvas.getAllByRole("searchbox", { name: "Suchen" });
    await userEvent.type(search, "K");
    await expect(args.onSearchChange).toHaveBeenCalledWith("K");
    search.blur();
  },
});

export const Existing = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "ev-2",
      detail: { kind: "existing", event: stammtisch },
      toast: { kind: "shown", key: 1, change: "saved" },
    },
  },
  play: async ({ args, canvas }) => {
    for (const value of [
      "Mi, 20.01.2027, 19:30 Uhr bis 22 Uhr",
      "Wöchentlich bis 31.03.2027",
      "Fällt aus am 10.02.2027",
      "Marktplatz 3, 69117 Heidelberg",
      "Intern – nur für Mitglieder",
    ]) {
      await expect(canvas.getAllByText(value)[0]).toBeVisible();
    }
    const [page] = canvas.getAllByRole("link", {
      name: "In neuem Tab öffnen",
    });
    await expect(page).toHaveAttribute(
      "href",
      "/app/events/2027-01-16-weihnachtskneipe",
    );
    await expect(page).toHaveAttribute("target", "_blank");
    const [unskip] = canvas.getAllByRole("button", {
      name: "Wieder stattfinden lassen",
    });
    await userEvent.click(unskip);
    await expect(args.onUnskip).toHaveBeenCalledWith("2027-02-10");
    const [actions] = canvas.getAllByRole("button", {
      name: "Aktionen für Stammtisch",
    });
    await userEvent.click(actions);
    const menu = await screen.findByRole("menu", {
      name: "Aktionen für Stammtisch",
    });
    await userEvent.click(
      within(menu).getByRole("menuitem", {
        name: "Einzelnen Termin ausfallen lassen",
      }),
    );
    await expect(args.onSkip).toHaveBeenCalledTimes(1);
    await userEvent.click(actions);
    await userEvent.click(
      within(
        await screen.findByRole("menu", { name: "Aktionen für Stammtisch" }),
      ).getByRole("menuitem", { name: "Einzelnen Termin absagen" }),
    );
    await expect(args.onCancelDate).toHaveBeenCalledTimes(1);
  },
});

export const Cancelled = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "ev-3",
      detail: { kind: "existing", event: vortrag },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("abgesagt")[0]).toBeVisible();
    for (const title of canvas.getAllByRole("heading", {
      name: "Vortrag: Geschichte des Hauses",
    })) {
      await expect(title).toHaveStyle({ textDecorationLine: "line-through" });
    }
    await expect(
      canvas.getAllByText("Öffentlich – für alle auf der Website")[0],
    ).toBeVisible();
  },
});

export const Create = meta.story({
  args: {
    state: {
      ...loaded,
      notice: "ends-before-start",
      dialog: {
        kind: "create",
        obligationOptions,
        form: {
          ...form,
          title: "",
          startsAt: "",
          titleProblem: "invalid",
          startProblem: "invalid",
        },
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = within(canvasElement.ownerDocument.body);
    await expect(
      dialog.getAllByText("Der Termin endet vor seinem Beginn.")[0],
    ).toBeVisible();
    const add = dialog
      .getAllByRole("button", { name: "Wiederholung hinzufügen" })
      .at(-1);
    await expect(add).toBeDefined();
    add?.click();
    await expect(args.onFormChange).toHaveBeenCalledWith(
      expect.objectContaining({
        repetition: {
          kind: "repeats",
          frequency: "weekly",
          interval: "1",
          until: "",
        },
      }),
    );
  },
});

export const EditRepeating = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "ev-1",
      detail: { kind: "existing", event: kneipe },
      dialog: {
        kind: "edit",
        obligationOptions,
        form: {
          ...form,
          isCancelled: true,
          repetition: {
            kind: "repeats",
            frequency: "monthly",
            interval: "0",
            until: "",
          },
          intervalProblem: "invalid",
          untilProblem: "invalid",
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = within(canvasElement.ownerDocument.body);
    const [cancelled] = dialog.getAllByRole("checkbox", {
      name: "Termin abgesagt",
    });
    await expect(cancelled).toBeChecked();
    const [hour] = dialog.getAllByRole("spinbutton", {
      name: /Stunde, Beginn/,
    });
    await expect(hour).toHaveTextContent("20");
  },
});

export const EditAllDay = meta.story({
  args: {
    state: {
      ...loaded,
      dialog: {
        kind: "edit",
        obligationOptions,
        form: { ...form, isAllDay: true },
      },
    },
  },
});

export const Skip = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "ev-2",
      detail: { kind: "existing", event: stammtisch },
      notice: "outside-series",
      dialog: { kind: "skip", date: "", dateProblem: "invalid" },
    },
  },
});

export const ConfirmDelete = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "ev-1",
      detail: { kind: "existing", event: kneipe },
      dialog: { kind: "delete", title: "Weihnachtskneipe" },
    },
  },
  play: async ({ args, canvasElement }) => {
    const [alert] = within(canvasElement.ownerDocument.body).getAllByRole(
      "alertdialog",
    );
    const [confirm] = within(alert).getAllByRole("button", { name: "Löschen" });
    await userEvent.click(confirm);
    await expect(args.onDialogSubmit).toHaveBeenCalledTimes(1);
  },
});

export const Searching = meta.story({
  args: {
    state: {
      ...loaded,
      search: "Kneipe",
      list: {
        months: [
          {
            key: "2027-01",
            year: 2027,
            month: 1,
            content: { kind: "loaded", events: [kneipe] },
          },
        ],
        isEndless: false,
        scrollTo: { key: "", count: 0 },
      },
    },
  },
});

export const Loading = meta.story({
  args: {
    state: {
      ...loaded,
      list: {
        ...loaded.list,
        months: [
          {
            key: "2027-01",
            year: 2027,
            month: 1,
            content: { kind: "loading" },
          },
        ],
      },
    },
  },
});

export const Failed = meta.story({
  args: {
    state: {
      ...loaded,
      notice: "failed",
      list: {
        ...loaded.list,
        months: [
          { key: "2027-01", year: 2027, month: 1, content: { kind: "failed" } },
        ],
      },
    },
  },
});
