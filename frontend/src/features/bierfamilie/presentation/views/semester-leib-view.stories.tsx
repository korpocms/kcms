import { expect } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { SemesterLeibView } from "./semester-leib-view";

const meta = preview.meta({
  title: "Features/Bierfamilie/SemesterLeib",
  component: SemesterLeibView,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: {
      kind: "loaded",
      links: [
        {
          leibfuxId: "m-1",
          leibfuxName: "Lena Probe",
          leibburschName: "Moritz Fischer",
          since: "2026-11-12",
        },
      ],
    },
    profileHref: (memberId: string) => `#${memberId}`,
  },
});

export const Loaded = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("link", { name: /Lena Probe/ })[0],
    ).toHaveAttribute("href", "#m-1");
    await expect(
      canvas.getAllByText(/Leibfux von Moritz Fischer/)[0],
    ).toBeVisible();
  },
});

export const Empty = meta.story({
  args: { state: { kind: "loaded", links: [] } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        "In diesem Semester gab es keine neuen Leibverhältnisse.",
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
