import { expect } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { SetupInProgressView } from "./setup-in-progress-view";

const meta = preview.meta({
  title: "Features/Installation/Setup in progress",
  component: SetupInProgressView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
});

export const ClaimedByOther = meta.story({
  play: async ({ canvas }) => {
    for (const heading of canvas.getAllByRole("heading", {
      name: "Die Einrichtung läuft gerade",
    })) {
      await expect(heading).toBeVisible();
    }
    await expect(canvas.queryAllByRole("textbox")).toEqual([]);
  },
});
