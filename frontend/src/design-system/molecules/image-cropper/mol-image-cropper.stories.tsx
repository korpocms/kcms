import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import type { ImageCrop } from "../../atoms/image-crop/atom-image-crop.tsx";
import { MolImageCropper } from "./mol-image-cropper.tsx";

/** A landscape picture drawn for the stories: sky, hills, and a sun. */
const PICTURE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 200'%3E%3Crect width='300' height='200' fill='%2387a9c9'/%3E%3Ccircle cx='230' cy='60' r='28' fill='%23f2d27a'/%3E%3Cpath d='M0 150 Q75 100 150 150 T300 140 V200 H0Z' fill='%235d8a5b'/%3E%3C/svg%3E";

const onCropChange = fn();

const meta = {
  title: "Molecules/ImageCropper",
  component: MolImageCropper,
  parameters: { screenshot: { widths: [390, 1280] } },
  args: {
    src: PICTURE,
    alt: "Gewähltes Bild",
    width: 300,
    height: 200,
    crop: { x: 50, y: 0, size: 200 },
    hint: "Ziehe das Bild, um den Ausschnitt zu wählen. Zoome mit dem Regler.",
    cropLabel: "Bildausschnitt",
    zoomLabel: "Zoom",
    zoomOutLabel: "Verkleinern",
    zoomInLabel: "Vergrößern",
    onCropChange,
  },
  render: function Render(args) {
    const [crop, setCrop] = useState<ImageCrop>(args.crop);
    return (
      <MolImageCropper
        {...args}
        crop={crop}
        onCropChange={(next) => {
          setCrop(next);
          args.onCropChange(next);
        }}
      />
    );
  },
} satisfies Meta<typeof MolImageCropper>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Zooming keeps the middle of the cut; moving stops at the picture's edge. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    // The story shows the cropper in the light and the dark theme; the
    // first one is tested.
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getAllByRole("button", { name: "Vergrößern" })[0] as HTMLElement,
    );
    await expect(onCropChange).toHaveBeenLastCalledWith({
      x: 70,
      y: 20,
      size: 160,
    });
    canvas.getAllByRole("button", { name: /Ziehe das Bild/ })[0]?.focus();
    await userEvent.keyboard(
      "{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}",
    );
    await expect(onCropChange).toHaveBeenLastCalledWith({
      x: 0,
      y: 20,
      size: 160,
    });
    await expect(
      canvas.getAllByRole("slider", { name: "Zoom" })[0],
    ).toHaveValue("1.25");
    await userEvent.click(
      canvas.getAllByRole("button", { name: "Verkleinern" })[0] as HTMLElement,
    );
    await expect(onCropChange).toHaveBeenLastCalledWith({
      x: 0,
      y: 0,
      size: 200,
    });
  },
};
