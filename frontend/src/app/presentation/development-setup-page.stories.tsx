import preview from "../../../.storybook/preview";
import { expect } from "storybook/test";
import { DevelopmentSetupPage } from "./development-setup-page";

const meta = preview.meta({
  title: "Pages/Development setup",
  component: DevelopmentSetupPage,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
});

export const Running = meta.story({
  play: async ({ canvas }) => {
    for (const heading of canvas.getAllByRole("heading", {
      name: "Entwicklungsumgebung",
    })) {
      await expect(heading).toBeVisible();
    }
    for (const message of canvas.getAllByText("React läuft.")) {
      await expect(message).toBeVisible();
    }
  },
});
