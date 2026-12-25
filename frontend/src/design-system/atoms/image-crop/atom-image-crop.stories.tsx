import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { AtomImageCrop } from "./atom-image-crop.tsx";

/** A portrait picture drawn for the stories: a figure against the sky. */
const PICTURE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 300'%3E%3Crect width='200' height='300' fill='%2387a9c9'/%3E%3Ccircle cx='100' cy='110' r='45' fill='%23f2d27a'/%3E%3Crect x='40' y='170' width='120' height='130' rx='40' fill='%235d8a5b'/%3E%3C/svg%3E";

const meta = {
  title: "Atoms/ImageCrop",
  component: AtomImageCrop,
  parameters: { screenshot: { widths: [390, 1280] } },
  args: {
    src: PICTURE,
    alt: "Gewähltes Bild",
    width: 200,
    height: 300,
    crop: { x: 20, y: 40, size: 160 },
    label: "Ausschnitt: Pfeiltasten verschieben, Plus und Minus zoomen",
    roleDescription: "Bildausschnitt",
    onCropChange: fn(),
  },
} satisfies Meta<typeof AtomImageCrop>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Keys move and zoom the picture behind the fixed square. */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    // The story shows the square in the light and the dark theme.
    within(canvasElement)
      .getAllByRole("button", { name: /Ausschnitt/ })[0]
      ?.focus();
    await userEvent.keyboard("{ArrowUp}");
    await expect(args.onCropChange).toHaveBeenLastCalledWith({
      x: 20,
      y: 32,
      size: 160,
    });
    await userEvent.keyboard("+");
    await expect(args.onCropChange).toHaveBeenLastCalledWith({
      x: 28,
      y: 48,
      size: 144,
    });
  },
};
