import { expect } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { SemesterEventsView } from "./semester-events-view";

const meta = preview.meta({
  title: "Features/Events/SemesterEvents",
  component: SemesterEventsView,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: {
      kind: "loaded",
      events: [
        {
          id: "e-1|2026-10-14",
          date: "2026-10-14",
          title: "Antrittskneipe",
          href: "#antrittskneipe",
          locationName: "Kneipsaal",
        },
        {
          id: "e-2|2026-12-08",
          date: "2026-12-08",
          title: "Stammtisch",
          href: "#stammtisch",
          locationName: "",
        },
      ],
    },
  },
});

export const Loaded = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("link", { name: "Antrittskneipe" })[0],
    ).toHaveAttribute("href", "#antrittskneipe");
    await expect(canvas.getAllByText("14.10.")[0]).toBeVisible();
  },
});

export const Empty = meta.story({
  args: { state: { kind: "loaded", events: [] } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        "In diesem Semester haben noch keine Veranstaltungen stattgefunden.",
      )[0],
    ).toBeVisible();
  },
});

export const Loading = meta.story({
  args: { state: { kind: "loading" } },
});

export const Failed = meta.story({
  args: { state: { kind: "failed" } },
});
