import { expect, fn, screen, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { PersonPanelView } from "./person-panel-view";

const meta = preview.meta({
  title: "Features/Members/PersonPanel",
  component: PersonPanelView,
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    open: {
      kind: "person",
      memberId: "m-1",
      name: { kind: "listed", name: "Max Muster" },
      profile: <p>Profil von Max Muster</p>,
    },
    onClose: fn(),
    onExpand: fn(),
  },
});

export const Listed = meta.story({
  play: async ({ args }) => {
    // Each theme opens the panel; the dark copy lies on top.
    const panel = within(
      (await screen.findAllByRole("dialog")).at(-1) ?? document.body,
    );
    await expect(
      panel.getByRole("heading", { name: "Max Muster" }),
    ).toBeVisible();
    await userEvent.click(panel.getByRole("button", { name: "Seite öffnen" }));
    await expect(args.onExpand).toHaveBeenCalledWith("m-1");
  },
});

export const Unlisted = meta.story({
  args: {
    open: {
      kind: "person",
      memberId: "m-2",
      name: { kind: "unlisted" },
      profile: <p>Profil</p>,
    },
  },
});

export const Closed = meta.story({ args: { open: { kind: "none" } } });
