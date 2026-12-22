import { expect } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type SemesterStatusState,
  SemesterStatusView,
} from "./semester-status-view";

const loaded: SemesterStatusState = {
  kind: "loaded",
  groups: [
    {
      statusName: "Fux",
      people: [
        { memberId: "m-1", name: "Lena Probe", since: "2026-10-14" },
        { memberId: "m-2", name: "Jonas Keller", since: "2026-11-02" },
      ],
    },
    {
      statusName: "Bursch",
      people: [
        { memberId: "m-3", name: "Moritz Fischer", since: "2026-12-05" },
      ],
    },
  ],
};

const meta = preview.meta({
  title: "Features/Members/SemesterStatus",
  component: SemesterStatusView,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    profileHref: (memberId: string) => `#${memberId}`,
    pictureOf: () => undefined,
  },
});

export const Loaded = meta.story({
  play: async ({ canvas }) => {
    const [fux] = canvas.getAllByRole("list", { name: "Fux" });
    const [bursch] = canvas.getAllByRole("list", { name: "Bursch" });
    await expect(fux?.children).toHaveLength(2);
    await expect(bursch?.children).toHaveLength(1);
    await expect(
      canvas.getAllByRole("link", { name: /Lena Probe/ })[0],
    ).toHaveAttribute("href", "#m-1");
  },
});

export const Empty = meta.story({
  args: { state: { kind: "loaded", groups: [] } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("In diesem Semester gab es keine Statuswechsel.")[0],
    ).toBeVisible();
  },
});

export const Loading = meta.story({
  args: { state: { kind: "loading" } },
});

export const Failed = meta.story({
  args: { state: { kind: "failed" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Die Statuswechsel konnten nicht geladen werden.")[0],
    ).toBeVisible();
  },
});
