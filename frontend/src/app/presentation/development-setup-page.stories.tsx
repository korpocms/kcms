import preview from "../../../.storybook/preview";
import { expect } from "storybook/test";
import { DevelopmentSetupPage } from "./development-setup-page";

const meta = preview.meta({
  title: "Pages/Development setup",
  component: DevelopmentSetupPage,
  parameters: {
    layout: "fullscreen",
  },
});

export const Checking = meta.story({
  args: {
    health: null,
    error: null,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent(
      "Checking the PHP API and database",
    );
  },
});

export const Connected = meta.story({
  args: {
    health: {
      status: "ok",
      database: "connected",
    },
    error: null,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent(
      "PHP API: ok · Database: connected",
    );
  },
});

export const ConnectionFailed = meta.story({
  args: {
    health: null,
    error: "Could not reach the API",
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent(
      "Setup check failed: Could not reach the API",
    );
  },
});
