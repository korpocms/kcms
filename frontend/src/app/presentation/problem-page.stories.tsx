import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../.storybook/preview";
import { ProblemPage } from "./problem-page";

const meta = preview.meta({
  title: "Pages/Problem",
  component: ProblemPage,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    problem: "failed",
    onAction: fn(),
  },
});

export const Failed = meta.story({
  args: { problem: "failed" },
  play: async ({ args, canvas }) => {
    const [retry] = canvas.getAllByRole("button", {
      name: "Erneut versuchen",
    });
    await userEvent.click(retry);
    await expect(args.onAction).toHaveBeenCalledTimes(1);
    retry.blur();
  },
});

export const NotFound = meta.story({
  args: { problem: "not-found" },
  play: async ({ canvas }) => {
    for (const heading of canvas.getAllByRole("heading", {
      name: "Seite nicht gefunden",
    })) {
      await expect(heading).toBeVisible();
    }
  },
});

export const NotFoundSignedOut = meta.story({
  args: { problem: "not-found-signed-out" },
  play: async ({ args, canvas }) => {
    const [logIn] = canvas.getAllByRole("button", { name: "Anmelden" });
    await userEvent.click(logIn);
    await expect(args.onAction).toHaveBeenCalledTimes(1);
    logIn.blur();
  },
});
