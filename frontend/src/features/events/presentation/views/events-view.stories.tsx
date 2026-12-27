import { expect, fn } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { EventEditor, type EventEditorState } from "./events-view";

const closed: EventEditorState = {
  dialog: { kind: "none" },
  notice: "none",
  toast: { kind: "none" },
  busy: "enabled",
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

/** Without a dialog the editor draws nothing in the page. */
export const Closed = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("dialog")).toBeNull();
  },
});
