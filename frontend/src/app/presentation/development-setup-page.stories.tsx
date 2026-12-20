import preview from "../../../.storybook/preview";
import { expect } from "storybook/test";
import { DevelopmentSetupPage } from "./development-setup-page";

const meta = preview.meta({
  title: "Pages/Development setup",
  component: DevelopmentSetupPage,
  parameters: {
    layout: "fullscreen",
    // A whole page outside @kcms/ui; a later change rebuilds it with it.
    themes: false,
    screenshot: { widths: [390, 1280] },
  },
});

export const Running = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("heading", { name: "Development setup" }),
    ).toBeVisible();
    await expect(canvas.getByText("React is running.")).toBeVisible();
  },
});
