import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import type { ImageControl } from "./editor-field";
import { storyImage } from "./image.stories-data";
import { ImageField } from "./image-field";

const house: ImageControl = {
  kind: "image",
  imageId: "i-1",
  alt: "Das Haus im Sommer",
  isDecorative: false,
  preview: {
    kind: "described",
    src: storyImage(0),
  },
  maxLength: 300,
};

const meta = preview.meta({
  title: "Features/Website/ImageField",
  component: ImageField,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    label: "Bild",
    image: house,
    error: "none",
    onPick: fn(),
    onChange: fn(),
  },
});

export const Described = meta.story({
  play: async ({ args, canvas }) => {
    const [decorative] = canvas.getAllByRole("checkbox", {
      name: "Das Bild ist reiner Schmuck",
    });
    await userEvent.click(decorative as HTMLElement);
    await expect(args.onChange).toHaveBeenCalledWith({
      kind: "image",
      imageId: "i-1",
      alt: "Das Haus im Sommer",
      isDecorative: true,
    });
    (document.activeElement as HTMLElement).blur();
  },
});

export const Decorative = meta.story({
  args: {
    image: {
      ...house,
      alt: "",
      isDecorative: true,
      preview: { kind: "decorative", src: storyImage(0) },
    },
  },
});

export const WithoutDescription = meta.story({
  args: {
    error: "alt-missing",
    image: {
      ...house,
      alt: "",
      preview: { kind: "described", src: storyImage(0) },
    },
  },
});

export const NoImage = meta.story({
  args: {
    error: "required",
    image: { ...house, imageId: null, alt: "", preview: { kind: "none" } },
  },
  play: async ({ args, canvas }) => {
    const [pick] = canvas.getAllByRole("button", { name: "Bild wählen" });
    await userEvent.click(pick as HTMLElement);
    await expect(args.onPick).toHaveBeenCalledTimes(1);
    (document.activeElement as HTMLElement).blur();
  },
});
