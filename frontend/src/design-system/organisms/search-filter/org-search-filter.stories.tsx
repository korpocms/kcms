import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";
import { useState } from "react";
import { glyphs } from "../../icons/glyphs.ts";
import type { FilterMenuSection } from "../filter-menu/org-filter-menu.tsx";
import {
  OrgSearchFilter,
  type SearchFilterProblem,
  type SearchFilterQueryLabels,
} from "./org-search-filter.tsx";
import {
  albumTagFilter,
  filter,
  statusFilter,
  periodFilter,
  periodTagFilter,
  visibilityFilter,
} from "./org-search-filter.stories-data.ts";

const SHORTCUT = { apple: "⌘F", other: "Strg+F" };

const meta = {
  title: "Organisms/SearchFilter",
  component: OrgSearchFilter,
  parameters: { screenshot: { widths: [390, 1280] } },
  args: {
    search: {
      label: "Mitglieder suchen",
      shortcutLabels: SHORTCUT,
      placeholder: "Mitglieder suchen, z. B. Max status:Fux",
      query: "",
      onQueryChange: fn(),
    },
    filter: statusFilter,
  },
} satisfies Meta<typeof OrgSearchFilter>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Search and filter, such as for the members: one row, also on a phone. */
export const SearchAndFilter: Story = {
  play: async ({ args, canvas }) => {
    const [search] = canvas.getAllByRole("combobox", {
      name: "Mitglieder suchen",
    });
    await userEvent.type(search, "M");
    await expect(args.search?.onQueryChange).toHaveBeenCalledWith("M");
    await expect(
      canvas.getAllByRole("button", { name: "Filter" }),
    ).not.toHaveLength(0);
    search.blur();
  },
};

/** A query and a changed filter: the button counts the changed section. */
export const Filtered: Story = {
  args: {
    search: {
      label: "Mitglieder suchen",
      shortcutLabels: SHORTCUT,
      placeholder: "Mitglieder suchen, z. B. Max status:Fux",
      query: "Müller",
      onQueryChange: fn(),
    },
    filter: filter(
      statusFilter.sections.map((section) =>
        section.kind === "multi"
          ? { ...section, selectedIds: ["fux"] }
          : section,
      ),
    ),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", { name: "Filter (1)" }),
    ).not.toHaveLength(0);
  },
};

/**
 * A search with its result below: how many it found and a link onward.
 * The tag names the status without the count the menu shows.
 */
export const SearchWithResult: Story = {
  args: {
    search: {
      label: "Mitglieder suchen",
      shortcutLabels: SHORTCUT,
      placeholder: "Mitglieder suchen, z. B. Max status:Fux",
      query: "Müller",
      onQueryChange: fn(),
    },
    filter: filter(
      statusFilter.sections.map((section) =>
        section.kind === "multi"
          ? { ...section, selectedIds: ["fux"] }
          : section,
      ),
    ),
    result: {
      text: "3 Personen",
      link: {
        label: "Auch in Dateien suchen",
        href: "/app/?suche=M%C3%BCller",
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("3 Personen")).not.toHaveLength(0);
    await expect(
      canvas.getAllByRole("button", { name: "Status: Fux, Status ändern" }),
    ).not.toHaveLength(0);
    await expect(
      canvas.queryAllByRole("button", { name: "Filter zurücksetzen" }),
    ).toHaveLength(0);
  },
};

/** Nothing found while a filter applies: the result offers its reset. */
export const NothingFound: Story = {
  args: {
    search: {
      label: "Mitglieder suchen",
      shortcutLabels: SHORTCUT,
      placeholder: "Mitglieder suchen, z. B. Max status:Fux",
      query: "Zander",
      onQueryChange: fn(),
    },
    filter: filter(
      statusFilter.sections.map((section) =>
        section.kind === "multi"
          ? { ...section, selectedIds: ["fux"] }
          : section,
      ),
    ),
    result: { text: "Niemand gefunden", isEmpty: true },
  },
  play: async ({ args, canvas }) => {
    const [reset] = canvas.getAllByRole("button", {
      name: "Filter zurücksetzen",
    });
    await userEvent.click(reset as HTMLElement);
    await expect(args.filter?.reset.onReset).toHaveBeenCalled();
  },
};

/**
 * An order that differs from its default shows as a tag too, so the bar
 * says what the filter button counts; × returns it to the default.
 */
export const OrderTag: Story = {
  args: {
    filter: filter(
      statusFilter.sections.map((section) =>
        section.kind === "single"
          ? { ...section, selectedId: "firstName" }
          : section,
      ),
    ),
  },
  play: async ({ args, canvas }) => {
    const [remove] = canvas.getAllByRole("button", {
      name: "Filter Sortieren entfernen",
    });
    await userEvent.click(remove as HTMLElement);
    const sort = args.filter?.sections[1];
    await expect(
      sort?.kind === "single" ? sort.options[0]?.onSelect : undefined,
    ).toHaveBeenCalled();
  },
};

/**
 * Typing a section's title or an option's name suggests the options of
 * single sections, such as the order; choosing one replaces the word.
 */
export const SuggestsOrder: Story = {
  args: {
    search: {
      label: "Mitglieder suchen",
      shortcutLabels: SHORTCUT,
      placeholder: "Mitglieder suchen, z. B. Max status:Fux",
      query: "Müller sort",
      onQueryChange: fn(),
      suggestions: { label: "Vorschläge", items: [] },
    },
  },
  play: async ({ args, canvas }) => {
    const [field] = canvas.getAllByRole("combobox", {
      name: "Mitglieder suchen",
    });
    await userEvent.click(field as HTMLElement);
    const [option] = await canvas.findAllByRole("option", { name: /Vorname/ });
    await userEvent.click(option as HTMLElement);
    await expect(args.search?.onQueryChange).toHaveBeenCalledWith("Müller");
    const sort = args.filter?.sections[1];
    await waitFor(() =>
      expect(
        sort?.kind === "single" ? sort.options[1]?.onSelect : undefined,
      ).toHaveBeenCalled(),
    );
  },
};

/** The files: a hint below the field. */
export const SearchInFolder: Story = {
  args: {
    search: {
      label: "Dateien suchen",
      shortcutLabels: SHORTCUT,
      placeholder: "Dateien suchen, z. B. Protokoll typ:pdf",
      query: "Satzung",
      onQueryChange: fn(),
      hint: { text: "In allen Ordnern suchen", href: "#all" },
    },
    filter: filter([
      {
        kind: "multi",
        id: "kind",
        title: "Art",
        selectedIds: ["folders", "files"],
        defaultIds: ["folders", "files"],
        options: [
          { id: "folders", label: "Ordner" },
          { id: "files", label: "Dateien" },
        ],
        onChange: fn(),
      },
    ]),
  },
};

/** Only a search, such as for the albums. */
export const SearchOnly: Story = {
  args: {
    search: {
      label: "Alben suchen",
      shortcutLabels: SHORTCUT,
      placeholder: "Alben suchen, z. B. Weihnachten 2021",
      query: "",
      onQueryChange: fn(),
    },
    filter: undefined,
  } as Story["args"],
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("button", { name: /Filter/ })).toEqual(
      [],
    );
  },
};

/**
 * Only a filter, such as in an album: the result takes the search's place,
 * so the filter stays at the end.
 */
export const FilterOnly: Story = {
  args: {
    search: undefined,
    result: { text: "48 Fotos" },
    filter: visibilityFilter(["internal", "public"]),
  } as Story["args"],
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("48 Fotos")).not.toHaveLength(0);
    await expect(canvas.queryAllByRole("searchbox")).toEqual([]);
  },
};

/** Only a filter, changed: the result says how many are left. */
export const FilterOnlyFiltered: Story = {
  args: {
    search: undefined,
    result: { text: "12 von 48 Fotos" },
    filter: visibilityFilter(["public"]),
  } as Story["args"],
};

/** Search for events with a semester filter, such as in a side panel. */
export const SearchInPanel: Story = {
  args: {
    search: {
      label: "Veranstaltung suchen",
      shortcutLabels: SHORTCUT,
      placeholder: "Veranstaltung suchen, z. B. Weihnachten 2021",
      query: "",
      onQueryChange: fn(),
    },
    filter: periodFilter,
  },
};

/** Checks that × or Backspace returned the section to its default. */
async function expectReset(section: FilterMenuSection | undefined) {
  if (section?.kind !== "multi") {
    throw new Error("The story needs a multi section.");
  }
  await expect(section.onChange).toHaveBeenCalledWith(section.defaultIds);
}

/**
 * The filter that applies as a tag inside the search: a press changes it,
 * × removes it.
 */
export const SearchWithTag: Story = {
  args: {
    search: {
      label: "Veranstaltung suchen",
      shortcutLabels: SHORTCUT,
      placeholder: "Veranstaltung suchen, z. B. Weihnachten 2021",
      query: "",
      onQueryChange: fn(),
    },
    filter: periodTagFilter,
  },
  play: async ({ args, canvas }) => {
    const [remove] = canvas.getAllByRole("button", {
      name: "Filter Semester entfernen",
    });
    await userEvent.click(remove as HTMLElement);
    await expectReset(args.filter?.sections[0]);
  },
};

/** A press on a tag opens its section of the filter to change it. */
export const TagOpen: Story = {
  args: SearchWithTag.args,
  play: async ({ canvas }) => {
    const [edit] = canvas.getAllByRole("button", {
      name: "Semester: WS 2026/27, Semester ändern",
    });
    await userEvent.click(edit as HTMLElement);
    await expect(
      await screen.findByRole("checkbox", { name: "WS 2026/27" }),
    ).toBeChecked();
  },
};

/** Backspace at the start of an empty query removes the last tag. */
export const BackspaceRemovesTag: Story = {
  args: SearchWithTag.args,
  play: async ({ args, canvas }) => {
    const [search] = canvas.getAllByRole("searchbox", {
      name: "Veranstaltung suchen",
    });
    await userEvent.click(search as HTMLElement);
    await userEvent.keyboard("{Backspace}");
    await expectReset(args.filter?.sections[0]);
    (search as HTMLElement).blur();
  },
};

/** Typed text after the tags; several tags wrap onto further rows. */
export const SearchWithTags: Story = {
  args: {
    search: {
      label: "Fotos suchen",
      shortcutLabels: SHORTCUT,
      placeholder: "Fotos suchen",
      query: "Kneipe",
      onQueryChange: fn(),
    },
    filter: albumTagFilter,
  },
};

/** Without a search the tags follow the result, such as in an album. */
export const FilterOnlyWithTags: Story = {
  args: {
    search: undefined,
    result: { text: "12 von 48 Fotos" },
    filter: albumTagFilter,
  } as Story["args"],
};

/**
 * Ctrl+F, or Command+F on Apple systems, focuses the search instead of
 * the browser's find; the shortcut shows while the search has no focus.
 */
export const ShortcutFocusesSearch: Story = {
  play: async ({ canvas }) => {
    const [search] = canvas.getAllByRole("combobox", {
      name: "Mitglieder suchen",
    });
    await expect(canvas.getAllByText(/Strg\+F|⌘F/)[0]).toBeVisible();
    await userEvent.keyboard("{Control>}f{/Control}");
    await userEvent.keyboard("{Meta>}f{/Meta}");
    await expect(search).toHaveFocus();
    await expect(canvas.getAllByText(/Strg\+F|⌘F/)[0]).not.toBeVisible();
    (search as HTMLElement).blur();
  },
};

const pickSemester = fn();
const pickEvent = fn();

/**
 * Suggestions below the field while it has the focus and a query, such as
 * a semester and events to filter by: the arrow keys move through them
 * and Enter chooses the active one.
 */
export const SearchWithSuggestions: Story = {
  args: {
    search: {
      label: "Veranstaltung suchen",
      shortcutLabels: SHORTCUT,
      placeholder: "Veranstaltung suchen, z. B. Weihnachten 2021",
      query: "Weihn",
      onQueryChange: fn(),
      suggestions: {
        label: "Vorschläge",
        items: [
          {
            id: "semester-ws26",
            label: "WS 2026/27",
            glyph: glyphs.calendar,
            group: "Filtern nach Semester",
            onSelect: pickSemester,
          },
          {
            id: "event-1",
            label: "Weihnachtskneipe",
            detail: "12. Dezember 2026",
            glyph: glyphs.images,
            group: "Filtern nach Veranstaltung",
            onSelect: pickEvent,
          },
        ],
      },
    },
    filter: periodFilter,
  },
  play: async ({ canvas }) => {
    const [search] = canvas.getAllByRole("combobox", {
      name: "Veranstaltung suchen",
    });
    await userEvent.click(search as HTMLElement);
    await expect(
      await screen.findByRole("option", { name: /Weihnachtskneipe/ }),
    ).toBeVisible();
    await expect(
      screen.getByRole("group", { name: "Filtern nach Veranstaltung" }),
    ).toBeVisible();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    await expect(pickEvent).toHaveBeenCalled();
  },
};

const MEMBER_SEARCH = {
  label: "Mitglieder suchen",
  shortcutLabels: SHORTCUT,
  placeholder: "Mitglieder suchen, z. B. Max status:Fux",
  onQueryChange: fn(),
};

/** The words of the shared search labels, as the catalogue words them. */
const QUERY_LABELS: SearchFilterQueryLabels = {
  complete: "Suche ergänzen",
  choose: "Alle",
  problems: {
    text: (problem) => {
      switch (problem.code) {
        case "unknownValue":
          return `${problem.keyword}: kennt „${problem.value}“ nicht.`;
        case "notAllowedInView":
          return `${problem.keyword}: gibt es auf dieser Seite nicht.`;
        case "unknownKeyword":
          return `Unbekannter Filter ${problem.keyword}:`;
        default:
          return `„${problem.value}“ passt hier nicht.`;
      }
    },
    offers: {
      values: "Möglich",
      keywords: "Filter auf dieser Seite",
      fix: "Meintest du",
    },
    fix: (part) => `${part} korrigieren`,
    remove: (part) => `${part} entfernen, wird nicht angewendet`,
  },
};

const removeProblem = fn();
const pickFix = fn();

/** A problem of a part, as the query's parser describes it. */
function problem(
  part: string,
  code: string,
  offers: SearchFilterProblem["offers"],
  fixes: readonly string[],
  name?: string,
): SearchFilterProblem {
  const colon = part.indexOf(":");
  return {
    id: part,
    part,
    code,
    keyword: part.slice(0, colon),
    ...(name === undefined ? {} : { name }),
    value: part.slice(colon + 1),
    offers,
    fixes: fixes.map((label) => ({ id: label, label, onSelect: pickFix })),
    onRemove: removeProblem,
  };
}

/**
 * A value the list does not know does not apply: a red tag, and below
 * the field a line that says what is wrong. The tag opens the filter's
 * own section, the statuses, so a pick replaces it.
 */
export const ProblemUnknownValue: Story = {
  args: {
    search: {
      ...MEMBER_SEARCH,
      query: "Weber",
      problems: [
        problem("status:Fuxx", "unknownValue", "values", [], "status"),
      ],
      queryLabels: QUERY_LABELS,
    },
    result: { text: "2 Mitglieder" },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("status: kennt „Fuxx“ nicht.").length,
    ).toBeGreaterThan(0);
    const [chip] = canvas.getAllByRole("button", {
      name: "status:Fuxx, status:Fuxx korrigieren",
    });
    await userEvent.click(chip as HTMLElement);
    await expect(
      await screen.findByRole("checkbox", { name: "Fux (8)" }),
    ).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  },
};

/**
 * A filter this list does not have: the tag offers the filters it has,
 * which replace it.
 */
export const ProblemNotOnThisPage: Story = {
  args: {
    search: {
      ...MEMBER_SEARCH,
      query: "",
      problems: [
        problem("semester:WS2025", "notAllowedInView", "keywords", [
          "status:",
          "sort:",
        ]),
      ],
      queryLabels: QUERY_LABELS,
    },
    result: { text: "27 Mitglieder" },
  },
  play: async ({ canvas }) => {
    pickFix.mockClear();
    const [chip] = canvas.getAllByRole("button", {
      name: "semester:WS2025, semester:WS2025 korrigieren",
    });
    await userEvent.click(chip as HTMLElement);
    await userEvent.click(
      await screen.findByRole("radio", { name: "status:" }),
    );
    await expect(pickFix).toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  },
};

/** A misspelt filter: the tag offers the fix. */
export const ProblemUnknownKeyword: Story = {
  args: {
    search: {
      ...MEMBER_SEARCH,
      query: "",
      problems: [
        problem("stauts:Fux", "unknownKeyword", "fix", ["status:Fux"]),
      ],
      queryLabels: QUERY_LABELS,
    },
    result: { text: "27 Mitglieder" },
  },
};

/**
 * A filter that applies next to a part that does not: the tag filters,
 * the red tag after it does not. Backspace removes the red tag first.
 */
export const ProblemNextToTag: Story = {
  args: {
    search: {
      ...MEMBER_SEARCH,
      query: "",
      problems: [
        problem("sort:alter", "unknownSortField", "values", [], "sort"),
      ],
      queryLabels: QUERY_LABELS,
    },
    filter: filter(
      statusFilter.sections.map((section) =>
        section.kind === "multi"
          ? { ...section, selectedIds: ["fux"] }
          : section,
      ),
    ),
    result: { text: "8 Mitglieder" },
  },
  play: async ({ canvas }) => {
    removeProblem.mockClear();
    const [search] = canvas.getAllByRole("combobox", {
      name: "Mitglieder suchen",
    });
    await userEvent.click(search as HTMLElement);
    await userEvent.keyboard("{Backspace}");
    await expect(removeProblem).toHaveBeenCalled();
    (search as HTMLElement).blur();
  },
};

/**
 * A filter without a value applies nothing: a plain tag, "Status:
 * Alle", that opens the filter's section, and no line below.
 */
export const EmptyFilter: Story = {
  args: {
    search: {
      ...MEMBER_SEARCH,
      query: "",
      problems: [
        {
          ...problem("status:", "emptyValue", "values", [], "status"),
          kind: "empty",
        },
      ],
      queryLabels: QUERY_LABELS,
    },
    result: { text: "27 Mitglieder" },
  },
  play: async ({ canvas }) => {
    const [tag] = canvas.getAllByRole("button", {
      name: "Status: Alle, Status ändern",
    });
    await userEvent.click(tag as HTMLElement);
    await expect(
      await screen.findByRole("checkbox", { name: "Fux (8)" }),
    ).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  },
};

/** Typing part of a keyword completes it under its own heading. */
export const Completions: Story = {
  args: {
    search: {
      ...MEMBER_SEARCH,
      query: "so",
      completions: [{ id: "keyword-sort", label: "sort:", onSelect: fn() }],
      queryLabels: QUERY_LABELS,
    },
  },
  play: async ({ canvas }) => {
    const [search] = canvas.getAllByRole("combobox", {
      name: "Mitglieder suchen",
    });
    await userEvent.click(search as HTMLElement);
    await expect(
      await screen.findByRole("group", { name: "Suche ergänzen" }),
    ).toBeVisible();
    (search as HTMLElement).blur();
  },
};

/** A status filter that keeps its own choice, as a page does. */
function StatefulStatus() {
  const [selectedIds, setSelectedIds] = useState<readonly string[]>(["fux"]);
  return (
    <OrgSearchFilter
      search={{ ...MEMBER_SEARCH, query: "" }}
      filter={filter(
        statusFilter.sections.map((section) =>
          section.kind === "multi"
            ? { ...section, selectedIds, onChange: setSelectedIds }
            : section,
        ),
      )}
    />
  );
}

/**
 * "Select all" in a tag's section returns the filter to its default, yet
 * the section stays open, so one option can be unchecked next. The tag
 * goes once the section closes.
 */
export const SelectAllKeepsTagOpen: Story = {
  render: () => <StatefulStatus />,
  play: async ({ canvas }) => {
    const [edit] = canvas.getAllByRole("button", {
      name: "Status: Fux, Status ändern",
    });
    await userEvent.click(edit as HTMLElement);
    await userEvent.click(
      await screen.findByRole("button", { name: "Alle auswählen" }),
    );
    const bursch = await screen.findByRole("checkbox", { name: "Bursch (8)" });
    await expect(bursch).toBeChecked();
    await userEvent.click(bursch);
    await expect(bursch).not.toBeChecked();
    await userEvent.keyboard("{Escape}");
    await expect(
      canvas.getAllByRole("button", {
        name: "Status: Fux, Alter Herr, Status ändern",
      }),
    ).not.toHaveLength(0);
  },
};

const FILE_SEARCH = {
  label: "Dateien suchen",
  shortcutLabels: SHORTCUT,
  placeholder: "z. B. Protokoll format:pdf",
  onQueryChange: fn(),
};

const PEOPLE = ["Klaus Becker", "Anna Weber", "Max Weber"];

/**
 * The uploader filter of the Dateiablage, which lists every member: with
 * the IDs chosen, set on purpose or not, and a typed value the list does
 * not name as one option with its text.
 */
function uploaderFilter(options: {
  readonly selectedIds: readonly string[];
  readonly isSet: boolean;
  readonly custom?: string;
}) {
  return filter([
    {
      kind: "multi",
      id: "by",
      title: "Hochgeladen von",
      selectedIds: options.selectedIds,
      defaultIds: PEOPLE,
      isSet: options.isSet,
      onUnset: fn(),
      options: [
        ...PEOPLE.map((name) => ({ id: name, label: name })),
        ...(options.custom === undefined
          ? []
          : [{ id: "custom", label: options.custom }]),
      ],
      onChange: fn(),
    },
  ]);
}

/**
 * von: without a name means everyone: chosen on purpose, it stays a tag,
 * "Hochgeladen von: Alle", whose panel lists every member.
 */
export const PersonFilterAll: Story = {
  args: {
    search: { ...FILE_SEARCH, query: "" },
    filter: uploaderFilter({ selectedIds: PEOPLE, isSet: true }),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", {
        name: "Hochgeladen von: Alle, Hochgeladen von ändern",
      }),
    ).not.toHaveLength(0);
  },
};

/** One member picked from the list: the tag names them. */
export const PersonFilterOne: Story = {
  args: {
    search: { ...FILE_SEARCH, query: "Protokoll" },
    filter: uploaderFilter({ selectedIds: ["Anna Weber"], isSet: true }),
  },
};

/**
 * Part of a name, von:Weber, matches every Weber by its words: it applies,
 * and the tag names the value as typed, "Hochgeladen von: Weber".
 */
export const PersonFilterPartOfName: Story = {
  args: {
    search: { ...FILE_SEARCH, query: "" },
    filter: uploaderFilter({
      selectedIds: ["custom"],
      isSet: true,
      custom: "Weber",
    }),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", {
        name: "Hochgeladen von: Weber, Hochgeladen von ändern",
      }),
    ).not.toHaveLength(0);
  },
};

/**
 * A name no member's words match, von:Xyz, does not apply: a red tag whose
 * panel lists the members, and a line that says so.
 */
export const PersonFilterNoMatch: Story = {
  args: {
    search: {
      ...FILE_SEARCH,
      query: "",
      problems: [
        {
          id: "von:Xyz",
          part: "von:Xyz",
          code: "unknownValue",
          keyword: "von",
          name: "by",
          value: "Xyz",
          offers: "values",
          fixes: PEOPLE.map((name) => ({
            id: name,
            label: name,
            onSelect: fn(),
          })),
          onRemove: fn(),
        },
      ],
      queryLabels: QUERY_LABELS,
    },
    filter: uploaderFilter({ selectedIds: PEOPLE, isSet: false }),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("von: kennt „Xyz“ nicht.").length,
    ).toBeGreaterThan(0);
  },
};
