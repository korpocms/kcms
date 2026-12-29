import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { BlockPanel, type KnownBlock } from "./block-panel";

const block: KnownBlock = {
  kind: "known",
  id: "b-1",
  position: 1,
  label: "Text",
  summary: "Geschichte",
  check: "fine",
  refused: "no",
  fields: [
    {
      name: "title",
      label: "Überschrift",
      isRequired: false,
      error: "none",
      control: { kind: "text", text: "Geschichte", maxLength: 200 },
    },
  ],
};

const meta = preview.meta({
  title: "Features/Website/BlockPanel",
  component: BlockPanel,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
    overlay: true,
  },
  args: {
    block,
    title: "1. Text",
    pages: [],
    onPickImage: fn(),
    onValueChange: fn(),
    onClose: fn(),
  },
});

export const Default = meta.story({
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    // One panel per theme: the last one lies on top and holds the focus.
    const inputs = await body.findAllByRole("textbox", {
      name: "Überschrift",
    });
    await userEvent.type(inputs.at(-1) as HTMLElement, "n");
    await expect(args.onValueChange).toHaveBeenCalledWith("b-1", "title", {
      kind: "text",
      text: "Geschichten",
    });
    const done = body.getAllByRole("button", { name: "Fertig" });
    await userEvent.click(done.at(-1) as HTMLElement);
    await expect(args.onClose).toHaveBeenCalled();
  },
});

export const Refused = meta.story({
  args: { block: { ...block, check: "flawed", refused: "yes" } },
});
