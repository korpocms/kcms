import { expect, fn, screen, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type DirectoryFilter,
  type DirectoryGroup,
  type DirectoryState,
  DirectoryView,
  type PersonMark,
  type StatusSection,
} from "./directory-view";

/** A single section as the query search builds it, for the stories. */
/** A sort section as the query search builds it, for the stories. */
function sortSection(ids: readonly string[], selectedId = ids[0] ?? "") {
  return {
    kind: "sort" as const,
    id: "sort" as const,
    selectedId,
    defaultId: ids[0] ?? "",
    isSet: selectedId !== (ids[0] ?? ""),
    onUnset: fn(),
    options: ids.map((option) => ({
      id: option,
      direction: "asc" as const,
      onSelect: fn(),
    })),
    direction: "asc" as const,
    onDirection: fn(),
  };
}

function singleSection(
  id: string,
  ids: readonly string[],
  selectedId = ids[0] ?? "",
) {
  return {
    kind: "single" as const,
    id,
    selectedId,
    defaultId: ids[0] ?? "",
    isSet: selectedId !== (ids[0] ?? ""),
    onUnset: fn(),
    options: ids.map((option) => ({ id: option, onSelect: fn() })),
  };
}

const SORTS = ["lastName", "firstName", "joined"];
const GROUPS = ["status", "none"];

const DEFAULT: DirectoryFilter = {
  scopes: ["members"],
  grouping: "status",
  sort: "lastName",
};

const NO_SEARCH = {
  query: "",
  marks: [],
  problems: [],
  completions: [],
} as const;

const STATUS_IDS = ["fux", "bursch", "ah"];

const onStatusChange = fn();

/** The status section with the chosen IDs, as the query search builds it. */
function statusSection(
  selectedIds: readonly string[],
  custom?: string,
): StatusSection {
  return {
    kind: "multi",
    id: "status",
    selectedIds,
    defaultIds: STATUS_IDS,
    options: [
      { id: "fux", label: "Fux", count: 1 },
      { id: "bursch", label: "Bursch", count: 1 },
      { id: "ah", label: "Alter Herr", count: 1 },
      ...(custom === undefined ? [] : [{ id: "custom", label: custom }]),
    ],
    onChange: onStatusChange,
  };
}

/** The page before any search, as most users see it first. */
const PAGE = {
  search: NO_SEARCH,
  suggestions: [],
  statusSections: [statusSection(STATUS_IDS)],
  filter: DEFAULT,
  sortSection: sortSection(SORTS),
  groupSection: singleSection("group", GROUPS),
  described: "members",
  former: "offered",
} as const;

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
    personHref: (id: string) => `/app/people/${id}`,
    open: { kind: "none" },
    onClose: fn(),
    onExpand: fn(),
    onQueryChange: fn(),
    onQueryCommit: fn(),
    onFilterChange: fn(),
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
    ).toHaveAttribute("href", "/app/people/1");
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
      sortSection: sortSection(SORTS, "joined"),
      groupSection: singleSection("group", GROUPS, "none"),
      described: "everyone",
      list: {
        kind: "loaded",
        scopes: SCOPES,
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

export const PersonOpen = meta.story({
  args: {
    open: {
      kind: "person",
      memberId: "1",
      name: { kind: "listed", name: "Anna Berg" },
      profile: <p>Profil von Anna Berg</p>,
    },
  },
  play: async ({ args }) => {
    // Each theme opens the person; the dark copy lies on top.
    const [, panel] = await screen.findAllByRole("dialog");
    const dialog = within(panel ?? document.body);
    await expect(dialog.getByText("Profil von Anna Berg")).toBeVisible();
    await userEvent.click(dialog.getByRole("button", { name: "Seite öffnen" }));
    await expect(args.onExpand).toHaveBeenCalledWith("1");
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
      statusSections: [statusSection(["bursch"])],
      list: {
        kind: "loaded",
        scopes: SCOPES,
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
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("1 Person")[0]).toBeVisible();
    await expect(
      canvas.getAllByRole("button", {
        name: "Status: Bursch, Status ändern",
      }),
    ).not.toHaveLength(0);
    const [remove] = canvas.getAllByRole("button", {
      name: "Filter Status entfernen",
    });
    await userEvent.click(remove as HTMLElement);
    await expect(onStatusChange).toHaveBeenLastCalledWith(STATUS_IDS);
    const [filter] = canvas.getAllByRole("button", { name: "Filter (1)" });
    await userEvent.click(filter as HTMLElement);
    await userEvent.click(
      await within(
        await screen.findByRole("dialog", { name: "Filter" }),
      ).findByRole("button", { name: /^Status/ }),
    );
    await expect(
      await screen.findByRole("checkbox", { name: "Bursch (1)" }),
    ).toBeChecked();
    await userEvent.click(
      await screen.findByRole("checkbox", { name: "Fux (1)" }),
    );
    await expect(onStatusChange).toHaveBeenLastCalledWith(["bursch", "fux"]);
    await userEvent.keyboard("{Escape}");
  },
});

/**
 * A status filter the menu cannot show, such as -status:Fux: it is a tag
 * with its text, and the menu shows it as one option.
 */
export const CustomStatus = meta.story({
  args: {
    state: {
      ...byStatusState,
      statusSections: [statusSection(["custom"], "-Fux")],
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", {
        name: "Status: -Fux, Status ändern",
      }),
    ).not.toHaveLength(0);
    const [filter] = canvas.getAllByRole("button", { name: "Filter (1)" });
    await userEvent.click(filter as HTMLElement);
    await userEvent.click(
      await within(
        await screen.findByRole("dialog", { name: "Filter" }),
      ).findByRole("button", { name: /^Status/ }),
    );
    await expect(
      await screen.findByRole("checkbox", { name: "-Fux" }),
    ).toBeChecked();
    await userEvent.keyboard("{Escape}");
  },
});

/** Typing suggests the statuses that match, to filter by as a tag. */
export const SuggestsStatuses = meta.story({
  args: {
    state: {
      ...byStatusState,
      search: {
        query: "bu",
        marks: [],
        problems: [],
        completions: [],
      },
      suggestions: [{ id: "status-bursch", label: "Bursch", onSelect: fn() }],
    },
  },
  play: async ({ args, canvas }) => {
    const [field] = canvas.getAllByRole("combobox", {
      name: "Personen durchsuchen",
    });
    await userEvent.click(field as HTMLElement);
    const [option] = await canvas.findAllByRole("option", { name: /Bursch/ });
    await userEvent.click(option as HTMLElement);
    await expect(args.state.suggestions[0]?.onSelect).toHaveBeenCalled();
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
      search: {
        query: "berg",
        marks: [],
        problems: [],
        completions: [],
      },
      list: {
        kind: "loaded",
        scopes: SCOPES,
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
    const [field] = canvas.getAllByRole("combobox", {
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
      search: {
        query: "Vogel",
        marks: [],
        problems: [],
        completions: [],
      },
      list: {
        kind: "loaded",
        scopes: SCOPES,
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
    await expect(canvas.getAllByText("Bursch · seit 2015")[0]).toBeVisible();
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
      search: {
        query: "Mayr",
        marks: [],
        problems: [],
        completions: [],
      },
      list: {
        kind: "loaded",
        scopes: SCOPES,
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
      search: {
        query: "Zander",
        marks: [],
        problems: [],
        completions: [],
      },
      list: {
        kind: "loaded",
        scopes: [{ scope: "members", count: 4 }],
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
 * A keyword this page does not have: a red tag that does not
 * apply, while the rest still searches; the tag offers the page's
 * filters.
 */
export const PartNotApplied = meta.story({
  args: {
    state: {
      ...byStatusState,
      search: {
        query: "Weber",
        marks: [],
        problems: [
          {
            id: "6-notAllowedInView",
            part: "semester:WS24",
            code: "notAllowedInView",
            keyword: "semester",
            value: "WS24",
            offers: "keywords",
            fixes: [
              { id: "status:", label: "status:", onSelect: fn() },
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
        name: "semester:WS24 entfernen, wird nicht angewendet",
      }).length,
    ).toBeGreaterThan(0);
    await expect(
      canvas.getAllByText("semester: gibt es auf dieser Seite nicht.").length,
    ).toBeGreaterThan(0);
  },
});
