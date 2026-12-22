import { expect, fn } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type DirectoryFilter,
  type DirectoryGroup,
  type DirectoryState,
  DirectoryView,
} from "./directory-view";

const DEFAULT: DirectoryFilter = { scope: "members", grouping: "status" };

function person(id: string, name: string, status: string | null) {
  return {
    id,
    name,
    status:
      status === null
        ? ({ kind: "none" } as const)
        : ({ kind: "named", name: status } as const),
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
  list: {
    kind: "loaded",
    groups: [
      byStatus("Fux", [person("2", "Jonas Klein", "Fux")]),
      byStatus("Bursch", [person("1", "Anna Berg", "Bursch")]),
      byStatus("Alter Herr", [person("3", "Heiner Niehaus", "Alter Herr")]),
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
  },
});

export const EveryoneUngrouped = meta.story({
  args: {
    state: {
      filter: { scope: "all", grouping: "none" },
      list: {
        kind: "loaded",
        groups: [
          {
            id: "all",
            heading: { kind: "none" },
            people: [
              person("1", "Anna Berg", "Bursch"),
              person("4", "Paul Weber", "Ausgetreten"),
              person("5", "Lena Vogt", null),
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
    await expect(canvas.getAllByText("Ausgetreten")[0]).toBeVisible();
    await expect(canvas.getAllByText("Ohne Status")[0]).toBeVisible();
  },
});

export const Loading = meta.story({
  args: { state: { filter: DEFAULT, list: { kind: "loading" } } },
});

export const LoadFailed = meta.story({
  args: { state: { filter: DEFAULT, list: { kind: "failed" } } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Die Personen konnten nicht geladen werden.")[0],
    ).toBeVisible();
  },
});
