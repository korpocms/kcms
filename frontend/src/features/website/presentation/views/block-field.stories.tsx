import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { BlockField, type EditorField } from "./block-field";

const heading: EditorField = {
  name: "title",
  label: "Überschrift",
  isRequired: false,
  error: "none",
  control: { kind: "text", text: "Geschichte", maxLength: 200 },
};

const meta = preview.meta({
  title: "Features/Website/BlockField",
  component: BlockField,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
  args: { field: heading, onChange: fn() },
});

export const Text = meta.story({
  play: async ({ args, canvas }) => {
    const [input] = canvas.getAllByRole("textbox", { name: "Überschrift" });
    await userEvent.type(input as HTMLElement, "n");
    await expect(args.onChange).toHaveBeenCalledWith({
      kind: "text",
      text: "Geschichten",
    });
    (input as HTMLElement).blur();
  },
});

export const RichText = meta.story({
  args: {
    field: {
      name: "text",
      label: "Text",
      isRequired: true,
      error: "none",
      control: {
        kind: "richText",
        text: "Erbaut **1901**.\n\n- Garten\n- Saal",
        maxLength: 20000,
      },
    },
  },
});

export const TooLong = meta.story({
  args: { field: { ...heading, error: "too-long" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("textbox", { name: "Überschrift" })[0],
    ).toHaveAccessibleDescription("Höchstens 200 Zeichen.");
  },
});
