import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";
import { useState } from "react";
import { glyphs } from "../../icons/glyphs.ts";
import type { FilterMenuSection } from "../filter-menu/org-filter-menu.tsx";
import { OrgSearchFilter } from "./org-search-filter.tsx";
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

/** The files: the open folder as a chip and a hint below the field. */
export const SearchInFolder: Story = {
  args: {
    search: {
      label: "Dateien suchen",
      shortcutLabels: SHORTCUT,
      placeholder: "Dateien suchen, z. B. Protokoll typ:pdf",
      query: "Satzung",
      onQueryChange: fn(),
      fixedChip: {
        label: "Protokolle",
        removeLabel: "Protokolle entfernen",
        onRemove: fn(),
      },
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

const STATUS_NAMES = ["Bursch", "Fux", "Alter Herr"];

const pickStatus = fn();
const removeProblem = fn();

/** The options of a problem, one per label. */
function choices(labels: readonly string[], onSelect: () => void) {
  return labels.map((label) => ({ id: label, label, onSelect }));
}

/**
 * A filter without its value does not apply: it shows as a red chip, and
 * below the field the statuses of this list, which replace it. The rest
 * of the query still searches.
 */
export const ProblemMissingValue: Story = {
  args: {
    search: {
      ...MEMBER_SEARCH,
      query: "",
      problems: [
        {
          id: "status",
          part: "status:",
          removeLabel: "status: entfernen, wird nicht angewendet",
          onRemove: removeProblem,
          text: "Hinter status: fehlt der Status. Auf dieser Seite gibt es:",
          options: choices(STATUS_NAMES, pickStatus),
        },
      ],
    },
    result: { text: "27 Mitglieder · 1 Filter wird nicht angewendet" },
  },
  play: async ({ canvas }) => {
    const [fux] = canvas.getAllByRole("button", { name: "Fux" });
    await userEvent.click(fux as HTMLElement);
    await expect(pickStatus).toHaveBeenCalled();
    const [remove] = canvas.getAllByRole("button", {
      name: "status: entfernen, wird nicht angewendet",
    });
    await userEvent.click(remove as HTMLElement);
    await expect(removeProblem).toHaveBeenCalled();
  },
};

/** A value the list does not know: the closest status comes first. */
export const ProblemUnknownValue: Story = {
  args: {
    search: {
      ...MEMBER_SEARCH,
      query: "Weber",
      problems: [
        {
          id: "status",
          part: "status:Fuxx",
          removeLabel: "status:Fuxx entfernen, wird nicht angewendet",
          onRemove: fn(),
          text: "„Fuxx“ ist kein Status. Auf dieser Seite gibt es:",
          options: choices(["Fux", "Bursch", "Alter Herr"], fn()),
        },
      ],
    },
    result: { text: "2 Mitglieder · 1 Filter wird nicht angewendet" },
  },
};

/**
 * A filter this list does not have: the filters it has, and a link to
 * the global search, where the filter applies.
 */
export const ProblemNotOnThisPage: Story = {
  args: {
    search: {
      ...MEMBER_SEARCH,
      query: "",
      problems: [
        {
          id: "semester",
          part: "semester:WS2025",
          removeLabel: "semester:WS2025 entfernen, wird nicht angewendet",
          onRemove: fn(),
          text: "Semester gibt es auf dieser Seite nicht. Hier filtern Sie nach:",
          options: choices(["Status", "Sortierung"], fn()),
          link: {
            text: "Semester in der globalen Suche suchen",
            href: "/app/?suche=semester%3AWS2025",
          },
        },
      ],
    },
    result: { text: "27 Mitglieder · 1 Filter wird nicht angewendet" },
  },
};

/** A misspelt filter: the fix replaces it. */
export const ProblemUnknownKeyword: Story = {
  args: {
    search: {
      ...MEMBER_SEARCH,
      query: "",
      problems: [
        {
          id: "stauts",
          part: "stauts:Fux",
          removeLabel: "stauts:Fux entfernen, wird nicht angewendet",
          onRemove: fn(),
          text: "Unbekannter Filter stauts:. Meinten Sie:",
          options: choices(["status:Fux"], fn()),
        },
      ],
    },
    result: { text: "27 Mitglieder · 1 Filter wird nicht angewendet" },
  },
};

/**
 * A filter that applies next to one that does not: the tag filters, the
 * red chip after it does not. Backspace removes the red chip first.
 */
export const ProblemNextToTag: Story = {
  args: {
    search: {
      ...MEMBER_SEARCH,
      query: "",
      problems: [
        {
          id: "sort",
          part: "sort:alter",
          removeLabel: "sort:alter entfernen, wird nicht angewendet",
          onRemove: removeProblem,
          text: "Nach „alter“ lässt sich hier nicht sortieren. Möglich:",
          options: choices(["Nachname", "Vorname"], fn()),
        },
      ],
    },
    filter: filter(
      statusFilter.sections.map((section) =>
        section.kind === "multi"
          ? { ...section, selectedIds: ["fux"] }
          : section,
      ),
    ),
    result: { text: "8 Mitglieder · 1 Filter wird nicht angewendet" },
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
