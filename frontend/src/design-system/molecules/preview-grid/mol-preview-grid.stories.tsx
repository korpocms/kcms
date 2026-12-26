import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { MolPreviewGrid } from "./mol-preview-grid.tsx";

/** A picture drawn for the stories, a landscape in its own colours. */
function picture(sky: string, land: string): string {
  return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 300'%3E%3Crect width='300' height='300' fill='%23${sky}'/%3E%3Cpath d='M0 220 Q75 160 150 220 T300 210 V300 H0Z' fill='%23${land}'/%3E%3C/svg%3E`;
}

const meta = {
  title: "Molecules/PreviewGrid",
  component: MolPreviewGrid,
  args: {
    label: "Ausgewählte Fotos",
    items: [
      { id: "1", src: picture("87a9c9", "5d8a5b"), name: "IMG_3010.jpg" },
      { id: "2", src: picture("c98787", "8a6a5b"), name: "IMG_3011.jpg" },
      { id: "3", src: picture("b7a0d6", "4f6f8f"), name: "IMG_3012.jpg" },
    ],
    removeLabel: (name: string) => `${name} entfernen`,
    onRemove: fn(),
  },
} satisfies Meta<typeof MolPreviewGrid>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Three chosen photos as small tiles. */
export const Default: Story = {};

/** The × of a tile removes that photo. */
export const Remove: Story = {
  play: async ({ args, canvas }) => {
    const [remove] = canvas.getAllByRole("button", {
      name: "IMG_3011.jpg entfernen",
    });
    await userEvent.click(remove as HTMLElement);
    await expect(args.onRemove).toHaveBeenCalledWith("2");
  },
};
