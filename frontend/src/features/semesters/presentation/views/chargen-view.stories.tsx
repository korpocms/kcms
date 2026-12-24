import { expect, fn, screen, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type ChargenRow,
  type ChargenState,
  ChargenView,
} from "./chargen-view";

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
  search: { query: "", marks: [], hint: { kind: "none" } },
  filter: { type: "both", discharged: "any" },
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
    onTypeChange: fn(),
    onDischargedChange: fn(),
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
    const [field] = canvas.getAllByRole("searchbox", {
      name: "Chargen und Ämter durchsuchen",
    });
    await userEvent.type(field as HTMLElement, "S");
    await expect(args.onQueryChange).toHaveBeenCalledWith("S");
  },
});

/**
 * A query the filter menu shows, sorted by member, with the matched
 * parts of each name emphasised and more rows to load.
 */
export const Searched = meta.story({
  args: {
    state: {
      search: {
        query: "Senior dechargiert:ja sort:mitglied",
        marks: [
          { start: 7, end: 19, kind: "keyword" },
          { start: 19, end: 21, kind: "value" },
          { start: 22, end: 27, kind: "keyword" },
          { start: 27, end: 35, kind: "value" },
        ],
        hint: { kind: "none" },
      },
      filter: { type: "both", discharged: "yes" },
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
    const [filter] = canvas.getAllByRole("button", { name: /^Filter \(1\)/ });
    await userEvent.click(filter as HTMLElement);
    await userEvent.click(
      await screen.findByRole("button", { name: "nur Ämter" }),
    );
    await expect(args.onTypeChange).toHaveBeenCalledWith(["office"]);
    await userEvent.keyboard("{Escape}");
  },
});

/** A typo finds a guess, in the guess look under a notice. */
export const Guessed = meta.story({
  args: {
    state: {
      ...loaded,
      search: { query: "Kassenwrt", marks: [], hint: { kind: "none" } },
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
 * A query no Charge or Amt matches; a filter the menu cannot show, such
 * as -dechargiert:ja, shows as Benutzerdefiniert.
 */
export const NothingFound = meta.story({
  args: {
    state: {
      ...loaded,
      search: {
        query: "Zebra -dechargiert:ja",
        marks: [
          { start: 6, end: 19, kind: "keyword" },
          { start: 19, end: 21, kind: "value" },
        ],
        hint: { kind: "none" },
      },
      filter: { type: "both", discharged: "custom" },
      table: { kind: "nothing-found" },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Keine Chargen oder Ämter gefunden").length,
    ).toBeGreaterThan(0);
    const [filter] = canvas.getAllByRole("button", { name: /^Filter \(1\)/ });
    await userEvent.click(filter as HTMLElement);
    await expect(
      await screen.findByRole("checkbox", { name: "Benutzerdefiniert" }),
    ).toBeChecked();
    await userEvent.keyboard("{Escape}");
  },
});

/**
 * A query with a keyword the table does not allow: it is marked, the
 * table shows no rows, and the hint links to the global search.
 */
export const QueryOutsideView = meta.story({
  args: {
    state: {
      ...loaded,
      search: {
        query: "Senior status:Fux",
        marks: [
          { start: 7, end: 17, kind: "problem" },
          { start: 7, end: 14, kind: "keyword" },
          { start: 14, end: 17, kind: "value" },
        ],
        hint: {
          kind: "outside-view",
          href: "/app/?suche=Senior%20status%3AFux",
        },
      },
      table: { kind: "invalid" },
    },
  },
  play: async ({ canvas }) => {
    const [link] = canvas.getAllByRole("link", {
      name: "Geht nur in der globalen Suche – dort öffnen",
    });
    await expect(link).toHaveAttribute(
      "href",
      "/app/?suche=Senior%20status%3AFux",
    );
    await expect(
      canvas.getAllByText("Diese Suche lässt sich hier nicht ausführen.")
        .length,
    ).toBeGreaterThan(0);
  },
});

/** A query that cannot be understood, such as dechargiert:vielleicht. */
export const QueryInvalid = meta.story({
  args: {
    state: {
      ...loaded,
      search: {
        query: "dechargiert:vielleicht",
        marks: [
          { start: 0, end: 22, kind: "problem" },
          { start: 0, end: 12, kind: "keyword" },
          { start: 12, end: 22, kind: "value" },
        ],
        hint: {
          kind: "invalid",
          href: "/app/?suche=dechargiert%3Avielleicht",
        },
      },
      table: { kind: "invalid" },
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
