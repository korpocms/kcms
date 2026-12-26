import { expect, fn, screen, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type DirectoryFilter,
  type DirectoryGroup,
  type DirectoryState,
  DirectoryView,
  type PersonMark,
} from "./directory-view";

const DEFAULT: DirectoryFilter = {
  scopes: ["members"],
  grouping: "status",
  sort: "lastName",
};

const NO_SEARCH = { query: "", marks: [], hint: { kind: "none" } } as const;

/** The page before any search, as most users see it first. */
const PAGE = {
  search: NO_SEARCH,
  filter: DEFAULT,
  status: { kind: "all" },
  described: "members",
  former: "offered",
} as const;

const STATUSES = [
  { id: "fux", name: "Fux", count: 1 },
  { id: "bursch", name: "Bursch", count: 1 },
  { id: "ah", name: "Alter Herr", count: 1 },
];

const SCOPES = [
  { scope: "members", count: 4 },
  { scope: "left", count: 1 },
  { scope: "died", count: 1 },
] as const;

const NONE: PersonMark = { kind: "none" };

function person(
  id: string,
  name: string,
  status: string | null,
  year: string,
  mark: PersonMark = NONE,
) {
  return {
    id,
    name,
    status:
      status === null
        ? ({ kind: "none" } as const)
        : ({ kind: "named", name: status } as const),
    joined: { kind: "year", year } as const,
    mark,
    nickname:
      name === "Anna Berg"
        ? ({ kind: "text", text: "„Bergziege“" } as const)
        : ({ kind: "empty" } as const),
    picture: { kind: "empty" } as const,
    chargen: name === "Anna Berg" ? ["Senior"] : [],
    birthday:
      name === "Anna Berg"
        ? ({ kind: "on", day: "2026-12-26" } as const)
        : name === "Jonas Klein"
          ? ({ kind: "today" } as const)
          : ({ kind: "none" } as const),
    match: { kind: "none" } as const,
  };
}

function byStatus(name: string, people: DirectoryGroup["people"]) {
  return {
    id: name,
    heading: { kind: "status", status: { kind: "named", name } } as const,
    people,
  };
}

const byStatusState: DirectoryState = {
  ...PAGE,
  list: {
    kind: "loaded",
    scopes: SCOPES,
    statuses: STATUSES,
    result: { kind: "all" },
    groups: [
      byStatus("Fux", [person("2", "Jonas Klein", "Fux", "2026")]),
      byStatus("Bursch", [
        person("1", "Anna Berg", "Bursch", "2024", { kind: "own" }),
      ]),
      byStatus("Alter Herr", [
        person("3", "Heiner Niehaus", "Alter Herr", "1978"),
      ]),
    ],
  },
};

const meta = preview.meta({
  title: "Features/Members/Directory",
  component: DirectoryView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: byStatusState,
    profileHref: (id: string) => `/app/profile/${id}`,
    onQueryChange: fn(),
    onFilterChange: fn(),
    onStatusFilter: fn(),
    onFilterReset: fn(),
  },
});

export const MembersByStatus = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        "Alle, die weder ausgetreten noch verstorben sind. Ausgetretene und Verstorbene findest du im Filter.",
      )[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByRole("heading", { name: "Fux (1)" })[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByRole("link", { name: "Anna Berg" })[0],
    ).toHaveAttribute("href", "/app/profile/1");
    await expect(canvas.getAllByText("„Bergziege“")[0]).toBeVisible();
    await expect(canvas.getAllByText("Senior")[0]).toBeVisible();
    await expect(canvas.getAllByText("Sa., 26.12.")[0]).toBeVisible();
    await expect(canvas.getAllByText("Heute")[0]).toBeVisible();
  },
});

export const EveryoneUngroupedByEntry = meta.story({
  args: {
    state: {
      ...PAGE,
      filter: {
        scopes: ["members", "left", "died"],
        grouping: "none",
        sort: "joined",
      },
      described: "everyone",
      list: {
        kind: "loaded",
        scopes: SCOPES,
        statuses: STATUSES,
        result: { kind: "all" },
        groups: [
          {
            id: "all",
            heading: { kind: "none" },
            people: [
              person("6", "Hermann Vogel", "Alter Herr", "1958", {
                kind: "died",
                on: "2024-03-12",
              }),
              person("3", "Heiner Niehaus", "Alter Herr", "1978"),
              person("4", "Paul Weber", "Bursch", "2020", {
                kind: "left",
                on: "2023-10-01",
              }),
              person("5", "Sophie Krämer", "Damenflor", "2023"),
            ],
          },
        ],
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("heading", { level: 2 })).toHaveLength(
      0,
    );
    await expect(
      canvas.getAllByText("Alter Herr · seit 1958")[0],
    ).toBeVisible();
    await expect(canvas.getAllByText("† 12.03.24")[0]).toBeVisible();
    await expect(
      canvas.getAllByText("Ausgetreten am 01.10.23")[0],
    ).toBeVisible();
  },
});

export const Loading = meta.story({
  args: { state: { ...PAGE, list: { kind: "loading" } } },
});

export const LoadFailed = meta.story({
  args: { state: { ...PAGE, list: { kind: "failed" } } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Die Personen konnten nicht geladen werden.")[0],
    ).toBeVisible();
  },
});

/**
 * The query chooses one status: it shows as a tag instead of text, the
 * status menu shows it, and choosing another writes it into the query.
 */
export const OneStatus = meta.story({
  args: {
    state: {
      ...PAGE,
      search: NO_SEARCH,
      status: { kind: "some", ids: ["bursch"] },
      list: {
        kind: "loaded",
        scopes: SCOPES,
        statuses: STATUSES,
        groups: [
          byStatus("Bursch", [person("1", "Anna Berg", "Bursch", "2024")]),
        ],
        result: {
          kind: "found",
          count: 1,
          globalSearchHref: "/app/?suche=status%3ABursch",
          shown: "scope",
          guesses: "none",
        },
      },
    },
  },
  play: async ({ args, canvas }) => {
    await expect(canvas.getAllByText("1 Person")[0]).toBeVisible();
    await expect(
      canvas.getAllByRole("button", {
        name: "Status: Bursch (1), Status ändern",
      }),
    ).not.toHaveLength(0);
    const [remove] = canvas.getAllByRole("button", {
      name: "Filter Status entfernen",
    });
    await userEvent.click(remove as HTMLElement);
    await expect(args.onStatusFilter).toHaveBeenCalledWith([
      "fux",
      "bursch",
      "ah",
    ]);
    const [filter] = canvas.getAllByRole("button", { name: "Filter (1)" });
    await userEvent.click(filter as HTMLElement);
    await expect(
      await screen.findByRole("checkbox", { name: "Bursch (1)" }),
    ).toBeChecked();
    await userEvent.click(
      await screen.findByRole("checkbox", { name: "Fux (1)" }),
    );
    await expect(args.onStatusFilter).toHaveBeenLastCalledWith([
      "bursch",
      "fux",
    ]);
    await userEvent.keyboard("{Escape}");
  },
});

/**
 * A status filter the menu cannot show, such as -status:Fux: the menu
 * shows it as custom.
 */
export const CustomStatus = meta.story({
  args: {
    state: {
      ...byStatusState,
      search: {
        query: "-status:Fux",
        marks: [
          { start: 0, end: 8, kind: "keyword" },
          { start: 8, end: 11, kind: "value" },
        ],
        hint: { kind: "none" },
      },
      status: { kind: "custom" },
    },
  },
  play: async ({ canvas }) => {
    const [filter] = canvas.getAllByRole("button", { name: "Filter (1)" });
    await userEvent.click(filter as HTMLElement);
    await expect(
      await screen.findByRole("checkbox", { name: "Benutzerdefiniert" }),
    ).toBeChecked();
    await userEvent.keyboard("{Escape}");
  },
});

/**
 * A search by name and Biername: the matched parts are emphasised, the
 * page says how many it found and offers the global search.
 */
export const Searched = meta.story({
  args: {
    state: {
      ...PAGE,
      search: { query: "berg", marks: [], hint: { kind: "none" } },
      list: {
        kind: "loaded",
        scopes: SCOPES,
        statuses: STATUSES,
        groups: [
          byStatus("Bursch", [
            {
              ...person("1", "Anna Berg", "Bursch", "2024"),
              match: {
                kind: "found",
                name: [[5, 9]],
                nickname: [[1, 5]],
                isGuess: false,
              },
            },
          ]),
        ],
        result: {
          kind: "found",
          count: 1,
          globalSearchHref: "/app/?suche=berg",
          shown: "scope",
          guesses: "none",
        },
      },
    },
  },
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByText("Berg", { selector: "mark" }).length,
    ).toBeGreaterThan(0);
    await expect(
      canvas.getAllByRole("link", {
        name: "Auch in Semestern, Chargen und Dateien suchen",
      })[0],
    ).toHaveAttribute("href", "/app/?suche=berg");
    const [field] = canvas.getAllByRole("searchbox", {
      name: "Personen durchsuchen",
    });
    await userEvent.type(field as HTMLElement, "e");
    await expect(args.onQueryChange).toHaveBeenCalledWith("berge");
  },
});

/**
 * None of the current people matched: the page shows those who left or
 * died instead, grouped by that, and says why.
 */
export const WidenedToFormer = meta.story({
  args: {
    state: {
      ...PAGE,
      search: { query: "Vogel", marks: [], hint: { kind: "none" } },
      list: {
        kind: "loaded",
        scopes: SCOPES,
        statuses: STATUSES,
        groups: [
          {
            id: "left",
            heading: { kind: "former", former: "left" },
            people: [
              {
                ...person("7", "Karl Vogel", "Bursch", "2015", {
                  kind: "left",
                  on: "2022-04-01",
                }),
                match: {
                  kind: "found",
                  name: [[5, 10]],
                  nickname: [],
                  isGuess: false,
                },
              },
            ],
          },
          {
            id: "died",
            heading: { kind: "former", former: "died" },
            people: [
              {
                ...person("6", "Hermann Vogel", "Alter Herr", "1958", {
                  kind: "died",
                  on: "2024-03-12",
                }),
                match: {
                  kind: "found",
                  name: [[8, 13]],
                  nickname: [],
                  isGuess: false,
                },
              },
            ],
          },
        ],
        result: {
          kind: "found",
          count: 2,
          globalSearchHref: "/app/?suche=Vogel",
          shown: "widened",
          guesses: "none",
        },
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        "Unter den aktuellen Personen heißt niemand so. Darum zeigt die Liste auch Ausgetretene und Verstorbene.",
      )[0],
    ).toBeVisible();
    await expect(canvas.getAllByText("2 Personen")[0]).toBeVisible();
    await expect(
      canvas.getAllByRole("heading", { name: "Ausgetreten (1)" })[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByRole("heading", { name: "Verstorben (1)" })[0],
    ).toBeVisible();
    // Former groups name the status on each card.
    await expect(canvas.getAllByText("Bursch")[0]).toBeVisible();
  },
});

/**
 * People found only because their names are written or sound like the
 * query: the page says so once and marks them with the guess look.
 */
export const Guessed = meta.story({
  args: {
    state: {
      ...PAGE,
      search: { query: "Mayr", marks: [], hint: { kind: "none" } },
      list: {
        kind: "loaded",
        scopes: SCOPES,
        statuses: STATUSES,
        groups: [
          byStatus("Bursch", [
            {
              ...person("8", "Fritz Meyer", "Bursch", "2021"),
              match: {
                kind: "found",
                name: [[6, 11]],
                nickname: [],
                isGuess: true,
              },
            },
          ]),
        ],
        result: {
          kind: "found",
          count: 1,
          globalSearchHref: "/app/?suche=Mayr",
          shown: "scope",
          guesses: "some",
        },
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Ähnlich geschrieben oder gesprochen")[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByText("Meyer", { selector: "mark" }).length,
    ).toBeGreaterThan(0);
  },
});

/** A search nobody matches, for a user who does not see former people. */
export const NothingFound = meta.story({
  args: {
    state: {
      ...PAGE,
      former: "hidden",
      search: { query: "Zander", marks: [], hint: { kind: "none" } },
      list: {
        kind: "loaded",
        scopes: [{ scope: "members", count: 4 }],
        statuses: STATUSES,
        groups: [],
        result: {
          kind: "found",
          count: 0,
          globalSearchHref: "/app/?suche=Zander",
          shown: "scope",
          guesses: "none",
        },
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Niemand heißt so.")[0]).toBeVisible();
    await expect(
      canvas.getAllByText(
        "Alle, die weder ausgetreten noch verstorben sind.",
      )[0],
    ).toBeVisible();
  },
});

/**
 * A query with a keyword the people page does not allow: no results, and
 * the hint links to the global search.
 */
export const QueryOutsideView = meta.story({
  args: {
    state: {
      ...PAGE,
      search: {
        query: "Weber semester:WS24",
        marks: [{ start: 6, end: 19, kind: "problem" }],
        hint: { kind: "outside-view", href: "/app/?suche=Weber" },
      },
      list: {
        kind: "loaded",
        scopes: SCOPES,
        statuses: STATUSES,
        groups: [],
        result: { kind: "invalid" },
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Diese Suche lässt sich hier nicht ausführen.")[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByRole("link", {
        name: "Geht nur in der globalen Suche – dort öffnen",
      })[0],
    ).toHaveAttribute("href", "/app/?suche=Weber");
  },
});
