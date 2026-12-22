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
  hiddenStatusIds: [],
  grouping: "status",
  sort: "lastName",
};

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
  filter: DEFAULT,
  shown: "members",
  list: {
    kind: "loaded",
    scopes: SCOPES,
    statuses: STATUSES,
    groups: [
      byStatus("Fux", [person("2", "Jonas Klein", "Fux", "2026")]),
      byStatus("Bursch", [person("1", "Anna Berg", "Bursch", "2024")]),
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
    onFilterChange: fn(),
    onFilterReset: fn(),
  },
});

export const MembersByStatus = meta.story({
  play: async ({ canvas }) => {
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
      filter: {
        scopes: ["members", "left", "died"],
        hiddenStatusIds: [],
        grouping: "none",
        sort: "joined",
      },
      shown: "everyone",
      list: {
        kind: "loaded",
        scopes: SCOPES,
        statuses: STATUSES,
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
  args: {
    state: { filter: DEFAULT, shown: "members", list: { kind: "loading" } },
  },
});

export const LoadFailed = meta.story({
  args: {
    state: { filter: DEFAULT, shown: "members", list: { kind: "failed" } },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Die Personen konnten nicht geladen werden.")[0],
    ).toBeVisible();
  },
});

/** Only one status shows; the filter counts it as a change. */
export const OneStatus = meta.story({
  args: {
    state: {
      filter: { ...DEFAULT, hiddenStatusIds: ["fux", "ah"] },
      shown: "members",
      list: {
        kind: "loaded",
        scopes: SCOPES,
        statuses: STATUSES,
        groups: [
          byStatus("Bursch", [person("1", "Anna Berg", "Bursch", "2024")]),
        ],
      },
    },
  },
  play: async ({ canvas }) => {
    const [filter] = canvas.getAllByRole("button", { name: /Filter/ });
    await userEvent.click(filter);
    await expect(
      await screen.findByRole("checkbox", { name: "Bursch (1)" }),
    ).toBeChecked();
    await expect(
      screen.getByRole("checkbox", { name: "Fux (1)" }),
    ).not.toBeChecked();
    await userEvent.keyboard("{Escape}");
  },
});
