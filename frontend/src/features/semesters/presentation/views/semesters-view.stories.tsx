import { expect, fn, screen, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type SemesterItem,
  type SemestersState,
  SemestersView,
} from "./semesters-view";

const current: SemesterItem = {
  id: "sem-1",
  displayName: "WS 2026/27",
  startsOn: "2026-10-01",
  end: { kind: "open" },
  isCurrent: true,
};

const semesters = [
  { ...current, highlights: [], isGuess: false },
  {
    id: "sem-2",
    displayName: "SS 2026",
    startsOn: "2026-04-01",
    end: { kind: "day", day: "2026-09-30" },
    isCurrent: false,
    highlights: [],
    isGuess: false,
  },
] as const;

const loaded: SemestersState = {
  search: { query: "", marks: [], hint: { kind: "none" } },
  list: { kind: "loaded", semesters, guesses: "none", more: "none" },
  filter: { period: "all", order: "newest" },
  selectedId: undefined,
  detail: { kind: "none" },
  dialog: { kind: "none" },
  notice: "none",
  toast: { kind: "none" },
  busy: "enabled",
};

const existing: SemestersState = {
  ...loaded,
  selectedId: "sem-1",
  detail: {
    kind: "existing",
    semester: current,
    assignments: [
      {
        id: "p-1|m-1",
        position: { kind: "known", name: "Senior" },
        member: { kind: "known", name: "Max Muster" },
        charge: "pending",
        canDischarge: true,
      },
      {
        id: "p-3|m-3",
        position: { kind: "known", name: "Fuchsmajor" },
        member: { kind: "known", name: "Erika Beispiel" },
        charge: "discharged",
        canDischarge: false,
      },
      {
        id: "p-2|m-2",
        position: { kind: "unknown" },
        member: { kind: "unknown" },
        charge: "none",
        canDischarge: false,
      },
    ],
  },
};

const form = {
  displayName: "WS 2026/27",
  startsOn: "2026-10-01",
  nameProblem: "none",
  startsOnProblem: "none",
} as const;

const meta = preview.meta({
  title: "Features/Semesters/Semesters",
  component: SemestersView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    onSelect: fn(),
    onDetailClose: fn(),
    onQueryChange: fn(),
    onPeriodChange: fn(),
    onOrderChange: fn(),
    onFilterReset: fn(),
    onLoadMore: fn(),
    onCreate: fn(),
    onEdit: fn(),
    onDelete: fn(),
    onAssign: fn(),
    onRemoveAssignment: fn(),
    onDischarge: fn(),
    onDisplayNameChange: fn(),
    onStartsOnChange: fn(),
    onPositionChange: fn(),
    onMemberChange: fn(),
    onDialogSubmit: fn(),
    onDialogClose: fn(),
  },
});

export const NothingSelected = meta.story({
  play: async ({ args, canvas }) => {
    await expect(canvas.getAllByText(/bis offen$/)[0]).toBeVisible();
    await expect(canvas.getAllByText(/bis 30\.09\.26$/)[0]).toBeVisible();
    const [semester] = canvas.getAllByRole("button", { name: /WS 2026\/27/ });
    await userEvent.click(semester);
    await expect(args.onSelect).toHaveBeenCalledWith("sem-1");
    const [field] = canvas.getAllByRole("searchbox", {
      name: "Semester durchsuchen",
    });
    await userEvent.type(field as HTMLElement, "W");
    await expect(args.onQueryChange).toHaveBeenCalledWith("W");
  },
});

/** A typo finds a guess, in the guess look under a notice. */
export const Guessed = meta.story({
  args: {
    state: {
      ...loaded,
      search: { query: "2062", marks: [], hint: { kind: "none" } },
      list: {
        kind: "loaded",
        semesters: [{ ...current, highlights: [[3, 7]], isGuess: true }],
        guesses: "some",
        more: "none",
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Ähnlich geschrieben oder gesprochen").length,
    ).toBeGreaterThan(0);
  },
});

/**
 * A query the period menu shows, with the matched parts of the names
 * emphasised and more semesters to load.
 */
export const Searched = meta.story({
  args: {
    state: {
      ...loaded,
      search: {
        query: "2026 endet-ab:heute",
        marks: [
          { start: 5, end: 14, kind: "keyword" },
          { start: 14, end: 19, kind: "value" },
        ],
        hint: { kind: "none" },
      },
      list: {
        kind: "loaded",
        semesters: [
          { ...current, highlights: [[3, 7]], isGuess: false },
          {
            id: "sem-2",
            displayName: "SS 2026",
            startsOn: "2026-04-01",
            end: { kind: "day", day: "2026-09-30" },
            isCurrent: false,
            highlights: [[3, 7]],
            isGuess: false,
          },
        ],
        guesses: "none",
        more: "available",
      },
      filter: { period: "upcoming", order: "newest" },
    },
  },
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByText("2026", { selector: "mark" }).length,
    ).toBeGreaterThan(0);
    const [more] = canvas.getAllByRole("button", { name: "Weitere laden" });
    await userEvent.click(more as HTMLElement);
    await expect(args.onLoadMore).toHaveBeenCalledTimes(1);
    await expect(
      canvas.getAllByRole("button", {
        name: "Zeitraum: Laufende und kommende, Zeitraum ändern",
      }),
    ).not.toHaveLength(0);
    const [filter] = canvas.getAllByRole("button", { name: /^Filter \(1\)/ });
    await userEvent.click(filter as HTMLElement);
    await userEvent.click(
      await screen.findByRole("radio", { name: "Älteste zuerst" }),
    );
    await expect(args.onOrderChange).toHaveBeenCalledWith("oldest");
  },
});

/**
 * Loading further semesters failed; the button tries again.
 */
export const LoadMoreFailed = meta.story({
  args: {
    state: {
      ...loaded,
      list: {
        kind: "loaded",
        semesters,
        guesses: "none",
        more: "failed",
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Weitere Einträge konnten nicht geladen werden.")
        .length,
    ).toBeGreaterThan(0);
  },
});

/**
 * A query with a keyword the semester list does not allow: it is marked,
 * the list shows no results, and the hint links to the global search.
 */
export const QueryOutsideView = meta.story({
  args: {
    state: {
      ...loaded,
      search: {
        query: "WS mitglied:Weber",
        marks: [
          { start: 3, end: 17, kind: "problem" },
          { start: 3, end: 12, kind: "keyword" },
          { start: 12, end: 17, kind: "value" },
        ],
        hint: {
          kind: "outside-view",
          href: "/app/?suche=WS%20mitglied%3AWeber",
        },
      },
      list: { kind: "invalid" },
    },
  },
  play: async ({ canvas }) => {
    const [link] = canvas.getAllByRole("link", {
      name: "Geht nur in der globalen Suche – dort öffnen",
    });
    await expect(link).toHaveAttribute(
      "href",
      "/app/?suche=WS%20mitglied%3AWeber",
    );
    await expect(
      canvas.getAllByText("Diese Suche lässt sich hier nicht ausführen.")
        .length,
    ).toBeGreaterThan(0);
  },
});

/**
 * A query that cannot be understood; the hint offers the explanation in
 * the global search.
 */
export const QueryInvalid = meta.story({
  args: {
    state: {
      ...loaded,
      search: {
        query: "nach:01-12-2025",
        marks: [
          { start: 0, end: 15, kind: "problem" },
          { start: 0, end: 5, kind: "keyword" },
          { start: 5, end: 15, kind: "value" },
        ],
        hint: { kind: "invalid", href: "/app/?suche=nach%3A01-12-2025" },
      },
      list: { kind: "invalid" },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("link", {
        name: "Suche unklar – in der globalen Suche erklären lassen",
      }).length,
    ).toBeGreaterThan(0);
  },
});

/**
 * A query no semester matches: the result line says so and offers the
 * reset. An end filter the menu cannot show, such as endet-nach:2030,
 * shows as Benutzerdefiniert.
 */
export const NothingFound = meta.story({
  args: {
    state: {
      ...loaded,
      search: {
        query: "endet-nach:2030",
        marks: [
          { start: 0, end: 11, kind: "keyword" },
          { start: 11, end: 15, kind: "value" },
        ],
        hint: { kind: "none" },
      },
      list: { kind: "nothing-found" },
      filter: { period: "custom", order: "newest" },
    },
  },
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByText("Keine Semester gefunden.").length,
    ).toBeGreaterThan(0);
    const [reset] = canvas.getAllByRole("button", {
      name: "Filter zurücksetzen",
    });
    await userEvent.click(reset as HTMLElement);
    await expect(args.onFilterReset).toHaveBeenCalled();
    const [filter] = canvas.getAllByRole("button", { name: /^Filter \(1\)/ });
    await userEvent.click(filter as HTMLElement);
    await expect(
      await screen.findByRole("checkbox", { name: "Benutzerdefiniert" }),
    ).toBeChecked();
    await userEvent.keyboard("{Escape}");
  },
});

export const Existing = meta.story({
  args: {
    state: { ...existing, toast: { kind: "shown", key: 1, change: "saved" } },
  },
  play: async ({ args, canvas }) => {
    for (const badge of canvas.getAllByText("Aktuelles Semester")) {
      await expect(badge).toBeVisible();
    }
    const [actions] = canvas.getAllByRole("button", {
      name: "Aktionen für Senior: Max Muster",
    });
    await userEvent.click(actions);
    const menu = await screen.findByRole("menu", {
      name: "Aktionen für Senior: Max Muster",
    });
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Dechargieren" }),
    );
    await expect(args.onDischarge).toHaveBeenCalledWith("p-1|m-1", true);
    await expect(
      canvas.getAllByRole("heading", { name: "Gefahrenbereich" })[0],
    ).toBeVisible();
    const [deleteButton] = canvas.getAllByRole("button", { name: "Löschen" });
    await userEvent.click(deleteButton);
    await expect(args.onDelete).toHaveBeenCalledTimes(1);
  },
});

export const Create = meta.story({
  args: {
    state: {
      ...loaded,
      notice: "start-taken",
      dialog: {
        kind: "create",
        form: {
          ...form,
          displayName: "",
          startsOn: "",
          nameProblem: "invalid",
          startsOnProblem: "invalid",
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = within(canvasElement.ownerDocument.body);
    for (const day of dialog.getAllByRole("spinbutton", {
      name: /Tag, Beginn/,
    })) {
      await expect(day).toHaveAttribute("aria-invalid", "true");
    }
    await expect(
      dialog.queryAllByRole("spinbutton", { name: /Ende/ }),
    ).toHaveLength(0);
    await expect(
      dialog.getAllByText(
        "An diesem Tag beginnt schon ein anderes Semester.",
      )[0],
    ).toBeVisible();
  },
});

export const Edit = meta.story({
  args: {
    state: { ...existing, busy: "pending", dialog: { kind: "edit", form } },
  },
});

export const Assign = meta.story({
  args: {
    state: {
      ...existing,
      notice: "refused",
      dialog: {
        kind: "assign",
        positionOptions: [{ value: "p-1", label: "Senior" }],
        memberOptions: [{ value: "m-1", label: "Max Muster" }],
        positionId: "p-1",
        memberId: "m-1",
      },
    },
  },
});

export const ConfirmDelete = meta.story({
  args: {
    state: { ...existing, dialog: { kind: "delete", name: "WS 2026/27" } },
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

export const ConfirmRemove = meta.story({
  args: {
    state: {
      ...existing,
      dialog: {
        kind: "remove",
        position: { kind: "known", name: "Senior" },
        member: { kind: "known", name: "Max Muster" },
      },
    },
  },
});

export const ChangeFailed = meta.story({
  args: { state: { ...existing, notice: "failed" } },
});

export const Empty = meta.story({
  args: { state: { ...loaded, list: { kind: "empty" } } },
  play: async ({ args, canvas }) => {
    const [, create] = canvas.getAllByRole("button", {
      name: "Neues Semester",
    });
    await userEvent.click(create);
    await expect(args.onCreate).toHaveBeenCalledTimes(1);
  },
});

export const Loading = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "sem-1",
      list: { kind: "loading" },
      detail: { kind: "loading" },
    },
  },
});

export const Failed = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "sem-1",
      list: { kind: "failed" },
      detail: { kind: "failed" },
    },
  },
});
