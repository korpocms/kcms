import { expect } from "storybook/test";
import preview from "../../../.storybook/preview";
import { CookiesRefusedPage } from "./cookies-refused-page";

const meta = preview.meta({
  title: "Pages/Cookies Refused",
  component: CookiesRefusedPage,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
});

export const CookiesRefused = meta.story({
  play: async ({ canvas }) => {
    for (const heading of canvas.getAllByRole("heading", {
      name: "Einrichtung und Anmeldung sind hier nicht möglich",
    })) {
      await expect(heading).toBeVisible();
    }
  },
});
