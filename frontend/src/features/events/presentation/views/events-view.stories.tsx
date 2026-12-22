import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  EventActionsMenu,
  EventEditor,
  type EventEditorState,
  EventManagement,
  type ManagedEvent,
} from "./events-view";

const closed: EventEditorState = {
  dialog: { kind: "none" },
  notice: "none",
  toast: { kind: "none" },
  busy: "enabled",
};

const stammtisch: ManagedEvent = {
  title: "Stammtisch",
  repeats: true,
  skipped: { kind: "dates", dates: ["2027-02-10"] },
  cancelled: { kind: "dates", dates: ["2027-02-17"] },
};

const management = {
  event: stammtisch,
  state: closed,
  onDuplicate: fn(),
  onDelete: fn(),
  onSkip: fn(),
  onUnskip: fn(),
  onCancelDate: fn(),
  onUncancel: fn(),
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
    onFrequencyChange: fn(),
    onDialogDateChange: fn(),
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
      within(menu).getByRole("menuitem", {
        name: "Einzelnen Termin entfernen",
      }),
    );
    await expect(management.onSkip).toHaveBeenCalledTimes(1);
  },
});

export const SeriesDates = meta.story({
  render: () => <EventManagement {...management} />,
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Entfernt: 10.02.2027")[0]).toBeVisible();
    const [uncancel] = canvas.getAllByRole("button", {
      name: "Absage zurücknehmen",
    });
    await userEvent.click(uncancel);
    await expect(management.onUncancel).toHaveBeenCalledWith("2027-02-17");
  },
});
