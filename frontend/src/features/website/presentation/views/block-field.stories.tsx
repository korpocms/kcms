import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { BlockField } from "./block-field";
import type { EditorField } from "./editor-field";
import { storyImage } from "./image.stories-data";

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
  args: {
    field: heading,
    resources: {
      pages: [
        { id: "p-1", name: "Unser Haus (/unser-haus)" },
        { id: "p-2", name: "Kontakt (/kontakt)" },
      ],
      onPickImage: fn(),
    },
    onChange: fn(),
  },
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

const picture: EditorField = {
  name: "image",
  label: "Bild",
  isRequired: true,
  error: "none",
  control: {
    kind: "image",
    imageId: "i-1",
    alt: "Das Haus im Sommer",
    isDecorative: false,
    preview: {
      kind: "described",
      src: storyImage(0),
    },
    maxLength: 300,
  },
};

const noPicture: EditorField = {
  ...picture,
  control: {
    kind: "image",
    imageId: null,
    alt: "",
    isDecorative: false,
    preview: { kind: "none" },
    maxLength: 300,
  },
};

export const Choice = meta.story({
  args: {
    field: {
      name: "layout",
      label: "Anordnung",
      isRequired: true,
      error: "none",
      control: {
        kind: "choice",
        choice: "imageLeft",
        appearance: "radios",
        options: [
          { value: "imageLeft", label: "Bild links" },
          { value: "imageRight", label: "Bild rechts" },
        ],
      },
    },
  },
  play: async ({ args, canvas }) => {
    const [right] = canvas.getAllByRole("radio", { name: "Bild rechts" });
    await userEvent.click(right as HTMLElement);
    await expect(args.onChange).toHaveBeenCalledWith({
      kind: "choice",
      choice: "imageRight",
    });
    (document.activeElement as HTMLElement).blur();
  },
});

export const ManyChoices = meta.story({
  args: {
    field: {
      name: "icon",
      label: "Symbol",
      isRequired: true,
      error: "none",
      control: {
        kind: "choice",
        choice: "home",
        appearance: "select",
        options: [
          { value: "home", label: "Haus" },
          { value: "bed", label: "Bett" },
          { value: "tree", label: "Baum" },
          { value: "beer", label: "Bierkrug" },
          { value: "music", label: "Musiknoten" },
          { value: "book", label: "Buch" },
        ],
      },
    },
  },
  play: async ({ args, canvas }) => {
    const [field] = canvas.getAllByRole("combobox", { name: /Symbol/ });
    await expect(field).toHaveValue("home");
    await userEvent.selectOptions(field as HTMLElement, "Buch");
    await expect(args.onChange).toHaveBeenCalledWith({
      kind: "choice",
      choice: "book",
    });
    (document.activeElement as HTMLElement).blur();
  },
});

export const List = meta.story({
  args: {
    field: {
      name: "images",
      label: "Bilder",
      isRequired: true,
      error: "none",
      control: {
        kind: "list",
        entryLabel: "Bild",
        minEntries: 1,
        maxEntries: 30,
        addState: "enabled",
        entries: [
          { id: "0", fields: [picture] },
          { id: "1", fields: [noPicture] },
        ],
      },
    },
  },
  play: async ({ args, canvas }) => {
    const press = async (name: string) => {
      const [button] = canvas.getAllByRole("button", { name });
      await userEvent.click(button as HTMLElement);
    };
    await press("Bild hinzufügen");
    await expect(args.onChange).toHaveBeenLastCalledWith({
      kind: "list",
      entries: { kind: "add" },
    });
    await press("Bild 2 nach oben");
    await expect(args.onChange).toHaveBeenLastCalledWith({
      kind: "list",
      entries: { kind: "move", id: "1", toIndex: 0 },
    });
    const [decorative] = canvas.getAllByRole("checkbox");
    await userEvent.click(decorative as HTMLElement);
    await expect(args.onChange).toHaveBeenLastCalledWith({
      kind: "list",
      entries: {
        kind: "change",
        id: "0",
        field: "image",
        change: {
          kind: "image",
          imageId: "i-1",
          alt: "Das Haus im Sommer",
          isDecorative: true,
        },
      },
    });
    (document.activeElement as HTMLElement).blur();
  },
});

export const EmptyList = meta.story({
  args: {
    field: {
      name: "images",
      label: "Bilder",
      isRequired: true,
      error: "too-few",
      control: {
        kind: "list",
        entryLabel: "Bild",
        minEntries: 1,
        maxEntries: 30,
        addState: "enabled",
        entries: [],
      },
    },
  },
});
