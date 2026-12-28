import { expect, fn, screen, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type ChargenRow,
  type ChargenState,
  ChargenView,
  type ChargenSection,
} from "./chargen-view";

const onDischargedChange = fn();
const onDischargedUnset = fn();
const onTypeChange = fn();

/** The discharged section with the chosen IDs, as the query search builds it. */
function dischargedSection(
  selectedIds: readonly string[],
  custom?: string,
): ChargenSection {
  return {
    kind: "multi",
    id: "discharged",
    selectedIds,
    defaultIds: ["yes", "no", "open"],
    isSet: selectedIds.length !== 3,
    onUnset: onDischargedUnset,
    options: [
      { id: "yes", label: "ja" },
      { id: "no", label: "nein" },
      { id: "open", label: "offen" },
      ...(custom === undefined ? [] : [{ id: "custom", label: custom }]),
    ],
    onChange: onDischargedChange,
  };
}

/** The kind section, both kinds shown, as the query search builds it. */
const TYPE_SECTION: ChargenSection = {
  kind: "multi",
  id: "type",
  selectedIds: ["charge", "office"],
  defaultIds: ["charge", "office"],
  isSet: false,
  onUnset: fn(),
  options: [
    { id: "charge", label: "charge" },
    { id: "office", label: "amt" },
  ],
  onChange: onTypeChange,
};

const discharged: ChargenRow = {
  id: "sem-2|p-1|m-2",
  look: "match",
  semester: { name: "SS 2026", highlights: [] },
  position: {
    name: "Senior",
    abbreviation: { kind: "abbreviation", text: "x" },
    highlights: [],
  },
  member: {
    kind: "known",
    id: "m-2",
    name: "Erika Beispiel",
    highlights: [],
  },
  discharged: "yes",
};

const rows: readonly ChargenRow[] = [
  {
    id: "sem-1|p-1|m-1",
    look: "match",
    semester: { name: "WS 2026/27", highlights: [] },
    position: {
      name: "Senior",
      abbreviation: { kind: "abbreviation", text: "x" },
      highlights: [],
    },
    member: { kind: "known", id: "m-1", name: "Max Muster", highlights: [] },
    discharged: "no",
  },
  discharged,
  {
    id: "sem-2|p-4|m-3",
    look: "match",
    semester: { name: "SS 2026", highlights: [] },
    position: {
      name: "Kassenwart",
      abbreviation: { kind: "none" },
      highlights: [],
    },
    member: { kind: "unknown" },
    discharged: "office",
  },
];

const loaded: ChargenState = {
  search: {
    query: "",
    marks: [],
    problems: [],
    completions: [],
  },
  suggestions: [],
  sections: [TYPE_SECTION, dischargedSection(["yes", "no", "open"])],
  dateSections: [],
  sort: { column: "semester", direction: "descending" },
  table: {
    kind: "loaded",
    rows,
    guesses: "none",
    total: 3,
    more: "none",
  },
};

const meta = preview.meta({
  title: "Features/Semesters/Chargen",
  component: ChargenView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    onQueryChange: fn(),
    onQueryCommit: fn(),
    onFilterReset: fn(),
    onSortChange: fn(),
    onLoadMore: fn(),
    onRowAction: fn(),
  },
});

/**
 * Every Charge and Amt, newest semester first. A row opens its member;
 * a column header sorts the table.
 */
export const Loaded = meta.story({
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByRole("gridcell", { name: "Senior (x)" }).length,
    ).toBeGreaterThan(0);
    const [member] = canvas.getAllByText("Max Muster");
    await userEvent.click(member as HTMLElement);
    await expect(args.onRowAction).toHaveBeenCalledWith("sem-1|p-1|m-1");
    const [header] = canvas.getAllByRole("columnheader", { name: "Mitglied" });
    await userEvent.click(header as HTMLElement);
    await expect(args.onSortChange).toHaveBeenCalledWith("member", true);
    const [field] = canvas.getAllByRole("combobox", {
      name: "Chargen und Ämter durchsuchen",
    });
    await userEvent.type(field as HTMLElement, "S");
    await expect(args.onQueryChange).toHaveBeenCalledWith("S");
  },
});

/**
 * A query with a discharged filter, which shows as a tag, sorted by
 * member, with the matched parts of each name emphasised, how many rows
 * it shows, and more rows to load.
 */
export const Searched = meta.story({
  args: {
    state: {
      ...loaded,
      search: {
        query: "Senior sort:mitglied",
        marks: [
          { start: 7, end: 12, kind: "keyword" },
          { start: 12, end: 20, kind: "value" },
        ],
        problems: [],
        completions: [],
      },
      sections: [TYPE_SECTION, dischargedSection(["yes"])],
      sort: { column: "member", direction: "ascending" },
      table: {
        kind: "loaded",
        rows: [
          {
            ...discharged,
            position: {
              name: "Senior",
              abbreviation: { kind: "abbreviation", text: "x" },
              highlights: [[0, 6]],
            },
          },
        ],
        guesses: "none",
        total: 140,
        more: "available",
      },
    },
  },
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByText("Senior", { selector: "mark" }).length,
    ).toBeGreaterThan(0);
    await expect(
      canvas.getAllByText("1 von 140 angezeigt").length,
    ).toBeGreaterThan(0);
    const [more] = canvas.getAllByRole("button", { name: "Weitere laden" });
    await userEvent.click(more as HTMLElement);
    await expect(args.onLoadMore).toHaveBeenCalledTimes(1);
    await expect(
      canvas.getAllByRole("button", {
        name: "Dechargiert: Ja, Dechargiert ändern",
      }),
    ).not.toHaveLength(0);
    const [remove] = canvas.getAllByRole("button", {
      name: "Filter Dechargiert entfernen",
    });
    await userEvent.click(remove as HTMLElement);
    await expect(onDischargedUnset).toHaveBeenCalled();
    const [filter] = canvas.getAllByRole("button", { name: /^Filter \(1\)/ });
    await userEvent.click(filter as HTMLElement);
    await userEvent.click(
      await within(
        await screen.findByRole("dialog", { name: "Filter" }),
      ).findByRole("button", { name: /^Art/ }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "nur Ämter" }),
    );
    await expect(onTypeChange).toHaveBeenCalledWith(["office"]);
    await userEvent.keyboard("{Escape}");
  },
});

/** Typing suggests the answers that match, to filter by as a tag. */
export const SuggestsAnswers = meta.story({
  args: {
    state: {
      ...loaded,
      search: {
        query: "ne",
        marks: [],
        problems: [],
        completions: [],
      },
      suggestions: [
        {
          id: "discharged-no",
          label: { kind: "answer", answer: "no" },
          onSelect: fn(),
        },
      ],
    },
  },
  play: async ({ args, canvas }) => {
    const [field] = canvas.getAllByRole("combobox", {
      name: "Chargen und Ämter durchsuchen",
    });
    await userEvent.click(field as HTMLElement);
    const [option] = await canvas.findAllByRole("option", { name: /Nein/ });
    await userEvent.click(option as HTMLElement);
    await expect(args.state.suggestions[0]?.onSelect).toHaveBeenCalled();
  },
});

/** A typo finds a guess, in the guess look under a notice. */
export const Guessed = meta.story({
  args: {
    state: {
      ...loaded,
      search: {
        query: "Kassenwrt",
        marks: [],
        problems: [],
        completions: [],
      },
      table: {
        kind: "loaded",
        rows: [
          {
            id: "sem-2|p-4|m-3",
            look: "guess",
            semester: { name: "SS 2026", highlights: [] },
            position: {
              name: "Kassenwart",
              abbreviation: { kind: "none" },
              highlights: [[0, 10]],
            },
            member: { kind: "unknown" },
            discharged: "office",
          },
        ],
        guesses: "some",
        total: 1,
        more: "none",
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Ähnlich geschrieben oder gesprochen").length,
    ).toBeGreaterThan(0);
    await expect(
      canvas.getAllByText("Kassenwart", { selector: "mark" }).length,
    ).toBeGreaterThan(0);
  },
});

/** Loading further rows failed; the button tries again. */
export const LoadMoreFailed = meta.story({
  args: {
    state: {
      ...loaded,
      table: {
        kind: "loaded",
        rows,
        guesses: "none",
        total: 300,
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

/** Without a way to open members, rows lead nowhere. */
export const WithoutMemberLinks = meta.story({
  args: { onRowAction: undefined },
});

/**
 * A query no Charge or Amt matches: the result line says so and offers
 * the reset. A discharged filter the menu cannot show, such as
 * -dechargiert:ja, is a tag with its text.
 */
export const NothingFound = meta.story({
  args: {
    state: {
      ...loaded,
      search: {
        query: "Zebra",
        marks: [],
        problems: [],
        completions: [],
      },
      sections: [TYPE_SECTION, dischargedSection(["custom"], "-ja")],
      table: { kind: "nothing-found" },
    },
  },
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByText("Keine Chargen oder Ämter gefunden").length,
    ).toBeGreaterThan(0);
    await expect(
      canvas.getAllByRole("button", {
        name: "Dechargiert: -ja, Dechargiert ändern",
      }),
    ).not.toHaveLength(0);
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
      ).findByRole("button", { name: /^Dechargiert/ }),
    );
    await expect(
      await screen.findByRole("checkbox", { name: "-ja" }),
    ).toBeChecked();
    await userEvent.keyboard("{Escape}");
  },
});

/**
 * A keyword this table does not have: a red tag that does not
 * apply, while the rest still searches; the tag offers the table's
 * filters.
 */
export const PartNotApplied = meta.story({
  args: {
    state: {
      ...loaded,
      search: {
        query: "Senior",
        marks: [],
        problems: [
          {
            id: "7-notAllowedInView",
            part: "status:Fux",
            code: "notAllowedInView",
            keyword: "status",
            value: "Fux",
            offers: "keywords",
            fixes: [
              { id: "typ:", label: "typ:", onSelect: fn() },
              { id: "mitglied:", label: "mitglied:", onSelect: fn() },
              { id: "semester:", label: "semester:", onSelect: fn() },
              { id: "position:", label: "position:", onSelect: fn() },
              { id: "charge:", label: "charge:", onSelect: fn() },
              { id: "amt:", label: "amt:", onSelect: fn() },
              { id: "dechargiert:", label: "dechargiert:", onSelect: fn() },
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
        name: "status:Fux entfernen, wird nicht angewendet",
      }).length,
    ).toBeGreaterThan(0);
    await expect(
      canvas.getAllByText("status: gibt es auf dieser Seite nicht.").length,
    ).toBeGreaterThan(0);
  },
});

/**
 * A value the keyword does not take: the hint offers the values it
 * takes, which replace it.
 */
export const WrongValue = meta.story({
  args: {
    state: {
      ...loaded,
      search: {
        query: "",
        marks: [],
        problems: [
          {
            id: "0-invalidYesNo",
            part: "dechargiert:vielleicht",
            code: "invalidYesNo",
            keyword: "dechargiert",
            value: "vielleicht",
            offers: "values",
            fixes: [
              { id: "ja", label: "ja", onSelect: fn() },
              { id: "nein", label: "nein", onSelect: fn() },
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
        name: "dechargiert:vielleicht entfernen, wird nicht angewendet",
      }).length,
    ).toBeGreaterThan(0);
    await expect(
      canvas.getAllByText("dechargiert: erwartet ja, nein oder offen.").length,
    ).toBeGreaterThan(0);
  },
});

/** No position was ever held. */
export const Empty = meta.story({
  args: { state: { ...loaded, table: { kind: "empty" } } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Noch keine Chargen oder Ämter").length,
    ).toBeGreaterThan(0);
  },
});

export const Loading = meta.story({
  args: { state: { ...loaded, table: { kind: "loading" } } },
});

export const Failed = meta.story({
  args: { state: { ...loaded, table: { kind: "failed" } } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Die Daten konnten nicht geladen werden.").length,
    ).toBeGreaterThan(0);
  },
});
