import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type SemesterItem,
  type SemestersState,
  SemestersView,
} from "./semesters-view";

const onOrderChoice = fn();

/** The period section as the query search builds it from zeitraum:. */
function periodSection(selectedIds: readonly string[], custom?: string) {
  return {
    kind: "multi" as const,
    id: "period",
    selectedIds,
    defaultIds: ["upcoming", "past"],
    isSet: selectedIds.length !== 2,
    onUnset: fn(),
    onChange: fn(),
    options: [
      { id: "upcoming", label: "laufend" },
      { id: "past", label: "vergangen" },
      ...(custom === undefined ? [] : [{ id: "custom", label: custom }]),
    ],
  };
}

/** The order section as the query search builds it from sort:. */
const ORDER_SECTION = {
  kind: "sort" as const,
  id: "sort" as const,
  selectedId: "start",
  defaultId: "start",
  isSet: false,
  onUnset: fn(),
  options: [{ id: "start", direction: "desc" as const, onSelect: fn() }],
  direction: "desc" as const,
  onDirection: onOrderChoice,
};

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
  search: {
    query: "",
    marks: [],
    problems: [],
    completions: [],
  },
  list: { kind: "loaded", semesters, guesses: "none", more: "none" },
  filter: {
    periodSections: [periodSection(["upcoming", "past"])],
    orderSection: ORDER_SECTION,
    dateSections: [],
  },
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
        charge: "open",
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
        id: "p-4|m-4",
        position: { kind: "known", name: "Consenior" },
        member: { kind: "known", name: "Karl Schmidt" },
        charge: "not-discharged",
        canDischarge: true,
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
    onOpenPage: fn(),
    onQueryChange: fn(),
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
    const [field] = canvas.getAllByRole("combobox", {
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
      search: {
        query: "2062",
        marks: [],
        problems: [],
        completions: [],
      },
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
        problems: [],
        completions: [],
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
      filter: {
        periodSections: [periodSection(["upcoming"])],
        orderSection: ORDER_SECTION,
        dateSections: [],
      },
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
      await within(
        await screen.findByRole("dialog", { name: "Filter" }),
      ).findByRole("button", { name: /^Sortieren/ }),
    );
    await userEvent.click(
      await screen.findByRole("radio", { name: "Aufsteigend" }),
    );
    await expect(onOrderChoice).toHaveBeenCalledWith("asc");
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
 * A keyword this list does not have: a red tag that does not
 * apply, while the rest still searches; the tag offers the list's
 * filters.
 */
export const PartNotApplied = meta.story({
  args: {
    state: {
      ...loaded,
      search: {
        query: "WS",
        marks: [],
        problems: [
          {
            id: "3-notAllowedInView",
            part: "mitglied:Weber",
            code: "notAllowedInView",
            keyword: "mitglied",
            value: "Weber",
            offers: "keywords",
            fixes: [
              { id: "nach:", label: "nach:", onSelect: fn() },
              { id: "vor:", label: "vor:", onSelect: fn() },
              { id: "sort:", label: "sort:", onSelect: fn() },
            ],
            onRemove: fn(),
          },
        ],
        completions: [],
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", {
        name: "mitglied:Weber entfernen, wird nicht angewendet",
      }).length,
    ).toBeGreaterThan(0);
    await expect(
      canvas.getAllByText("mitglied: gibt es auf dieser Seite nicht.").length,
    ).toBeGreaterThan(0);
  },
});

/**
 * A date in no format the search knows: the hint says how to write
 * one, and the rest still searches.
 */
export const WrongDate = meta.story({
  args: {
    state: {
      ...loaded,
      search: {
        query: "",
        marks: [],
        problems: [
          {
            id: "0-invalidDate",
            part: "nach:01-12-2025",
            code: "invalidDate",
            keyword: "nach",
            value: "01-12-2025",
            offers: "values",
            fixes: [{ id: "heute", label: "heute", onSelect: fn() }],
            onRemove: fn(),
          },
        ],
        completions: [],
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", {
        name: "nach:01-12-2025 entfernen, wird nicht angewendet",
      }).length,
    ).toBeGreaterThan(0);
    await expect(
      canvas.getAllByText(
        "„01-12-2025“ ist kein Datum. Schreibe zum Beispiel 01.12.2025, 12.2025 oder 2025.",
      ).length,
    ).toBeGreaterThan(0);
  },
});

/**
 * A query no semester matches: the result line says so and offers the
 * reset. A period the menu cannot show, such as -zeitraum:laufend, shows
 * as one option with its text.
 */
export const NothingFound = meta.story({
  args: {
    state: {
      ...loaded,
      search: {
        query: "",
        marks: [],
        problems: [],
        completions: [],
      },
      list: { kind: "nothing-found" },
      filter: {
        periodSections: [periodSection(["custom"], "-laufend")],
        orderSection: ORDER_SECTION,
        dateSections: [],
      },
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
    await userEvent.click(
      await within(
        await screen.findByRole("dialog", { name: "Filter" }),
      ).findByRole("button", { name: /^Zeitraum/ }),
    );
    await expect(
      await screen.findByRole("checkbox", { name: "-laufend" }),
    ).toBeChecked();
    await userEvent.keyboard("{Escape}");
  },
});

export const Existing = meta.story({
  args: {
    state: { ...existing, toast: { kind: "shown", key: 1, change: "saved" } },
  },
  play: async ({ args }) => {
    // Each theme opens the semester; the dark copy lies on top.
    const panel = within(
      (await screen.findAllByRole("dialog")).at(-1) ?? document.body,
    );
    await userEvent.click(panel.getByRole("button", { name: "Seite öffnen" }));
    await expect(args.onOpenPage).toHaveBeenCalledTimes(1);
    await userEvent.click(
      panel.getByRole("button", { name: "Aktionen für Senior: Max Muster" }),
    );
    let menu = await screen.findByRole("menu", {
      name: "Aktionen für Senior: Max Muster",
    });
    await expect(
      within(menu).getByRole("menuitem", { name: "Nicht dechargieren" }),
    ).toBeVisible();
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Dechargieren" }),
    );
    await expect(args.onDischarge).toHaveBeenCalledWith("p-1|m-1", true);
    await waitFor(() =>
      expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
    );
    await userEvent.click(
      panel.getByRole("button", { name: "Aktionen für WS 2026/27" }),
    );
    menu = await screen.findByRole("menu", { name: "Aktionen für WS 2026/27" });
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Löschen" }),
    );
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
