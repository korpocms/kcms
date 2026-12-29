import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { noImage } from "./image.stories-data";
import { SeoFields, type SeoText } from "./seo-fields";

const text = (value: string, error: SeoText["error"] = "none"): SeoText => ({
  text: value,
  maxLength: 200,
  error,
});

const meta = preview.meta({
  title: "Features/Website/SeoFields",
  component: SeoFields,
  parameters: { layout: "padded", screenshot: { widths: [390, 1280] } },
  args: {
    form: {
      image: noImage,
      imageError: "none",
      texts: {
        searchTitle: text("Unser Haus in Köln"),
        description: text("Zimmer, Garten und Kneipe mitten in Köln."),
        socialTitle: text(""),
        socialDescription: text(""),
      },
      indexing: "listed",
    },
    onTextChange: fn(),
    onIndexingChange: fn(),
    onPickImage: fn(),
    onImageChange: fn(),
  },
});

export const Listed = meta.story({
  play: async ({ args, canvas }) => {
    const [box] = canvas.getAllByRole("checkbox");
    await userEvent.click(box as HTMLElement);
    await expect(args.onIndexingChange).toHaveBeenCalledWith("hidden");
    (document.activeElement as HTMLElement).blur();
  },
});

export const HiddenAndTooLong = meta.story({
  args: {
    form: {
      image: noImage,
      imageError: "none",
      texts: {
        searchTitle: text("x".repeat(201), "too-long"),
        description: text(""),
        socialTitle: text(""),
        socialDescription: text(""),
      },
      indexing: "hidden",
    },
  },
});
