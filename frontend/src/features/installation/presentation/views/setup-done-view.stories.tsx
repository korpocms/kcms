import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { SetupDoneView } from "./setup-done-view";

const meta = preview.meta({
  title: "Features/Installation/Setup done",
  component: SetupDoneView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: { onShowLogin: fn() },
});

export const Installed = meta.story({
  play: async ({ args, canvas }) => {
    const [login] = canvas.getAllByRole("button", { name: "Zur Anmeldung" });
    await userEvent.click(login);
    await expect(args.onShowLogin).toHaveBeenCalledTimes(1);
    login.blur();
  },
});
