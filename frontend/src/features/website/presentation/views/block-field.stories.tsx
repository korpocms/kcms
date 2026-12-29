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

const count: EditorField = {
  name: "count",
  label: "Anzahl der Termine",
  isRequired: true,
  error: "none",
  control: { kind: "number", number: 5, minimum: 1, maximum: 20 },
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

export const WholeNumber = meta.story({
  args: { field: count },
  play: async ({ args, canvas }) => {
    const [input] = canvas.getAllByRole("textbox", { name: count.label });
    await userEvent.type(input as HTMLElement, "x");
    await expect(args.onChange).toHaveBeenLastCalledWith({
      kind: "number",
      number: 5,
    });
    await userEvent.type(input as HTMLElement, "0");
    await expect(args.onChange).toHaveBeenLastCalledWith({
      kind: "number",
      number: 50,
    });
    await userEvent.clear(input as HTMLElement);
    await expect(args.onChange).toHaveBeenLastCalledWith({
      kind: "number",
      number: null,
    });
    (input as HTMLElement).blur();
  },
});

export const OutOfRange = meta.story({
  args: {
    field: {
      ...count,
      error: "out-of-range",
      control: { kind: "number", number: 50, minimum: 1, maximum: 20 },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("textbox", { name: count.label })[0],
    ).toHaveAccessibleDescription("Gib eine Zahl von 1 bis 20 ein.");
  },
});
