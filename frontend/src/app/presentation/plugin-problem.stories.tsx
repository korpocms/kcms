import { expect } from "storybook/test";
import preview from "../../../.storybook/preview";
import { PluginProblem } from "./plugin-problem";

const meta = preview.meta({
  title: "Pages/Plugin problem",
  component: PluginProblem,
  parameters: {
    screenshot: { widths: [390, 1280] },
  },
  args: {
    problem: "failed",
  },
});

export const Failed = meta.story({
  args: { problem: "failed" },
  play: async ({ canvas }) => {
    for (const heading of canvas.getAllByRole("heading", {
      name: "Diese Erweiterung funktioniert gerade nicht",
    })) {
      await expect(heading).toBeVisible();
    }
  },
});

export const NeedsBuiltApp = meta.story({
  args: { problem: "needs-built-app" },
  play: async ({ canvas }) => {
    for (const heading of canvas.getAllByRole("heading", {
      name: "Erweiterung nur in der gebauten Anwendung",
    })) {
      await expect(heading).toBeVisible();
    }
  },
});

export const NotFound = meta.story({
  args: { problem: "not-found" },
});
