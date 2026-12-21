import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { MigrationView } from "./migration-view";

const meta = preview.meta({
  title: "Features/Installation/Migration",
  component: MigrationView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: { status: { kind: "idle" } },
    onSubmit: fn(),
  },
});

export const Idle = meta.story({
  play: async ({ args, canvas }) => {
    const [start] = canvas.getAllByRole("button", { name: "Tabellen anlegen" });
    await userEvent.click(start);
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
    start.blur();
  },
});

export const Running = meta.story({
  args: { state: { status: { kind: "running" } } },
  play: async ({ canvas }) => {
    for (const button of canvas.getAllByRole("button", {
      name: "Tabellen anlegen",
    })) {
      await expect(button).toHaveAttribute("aria-disabled", "true");
    }
    for (const status of canvas.getAllByRole("status")) {
      await expect(status).toHaveTextContent("werden angelegt");
    }
  },
});

export const Failed = meta.story({
  args: { state: { status: { kind: "failed" } } },
  play: async ({ canvas }) => {
    for (const alert of canvas.getAllByRole("alert")) {
      await expect(alert).toHaveTextContent("nicht angelegt werden");
    }
  },
});
