import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  EventActionsMenu,
  EventEditor,
  type EventEditorState,
  type ManagedEvent,
} from "./events-view";

const closed: EventEditorState = {
  dialog: { kind: "none" },
  notice: "none",
  toast: { kind: "none" },
  busy: "enabled",
};

const stammtisch: ManagedEvent = { title: "Stammtisch" };

const management = {
  event: stammtisch,
  state: closed,
  onDuplicate: fn(),
  onDelete: fn(),
};

const meta = preview.meta({
  title: "Features/Events/EventEditor",
  component: EventEditor,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: closed,
    onFormChange: fn(),
    onVisibilityChange: fn(),
    onDialogSubmit: fn(),
    onDialogClose: fn(),
  },
});

export const ActionsMenu = meta.story({
  render: () => <EventActionsMenu {...management} />,
  play: async ({ canvas, canvasElement }) => {
    const [actions] = canvas.getAllByRole("button", {
      name: "Aktionen für Stammtisch",
    });
    await userEvent.click(actions);
    const menu = await within(canvasElement.ownerDocument.body).findByRole(
      "menu",
      { name: "Aktionen für Stammtisch" },
    );
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Duplizieren" }),
    );
    await expect(management.onDuplicate).toHaveBeenCalledTimes(1);
  },
});
