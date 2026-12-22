import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { AtomFileButton } from "./atom-file-button.tsx";

const meta = {
  title: "Atoms/FileButton",
  component: AtomFileButton,
  args: { label: "Foto hochladen", onSelect: fn() },
} satisfies Meta<typeof AtomFileButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    const [field] = canvas.getAllByLabelText("Foto hochladen");
    await userEvent.upload(
      field as HTMLElement,
      new File(["x"], "foto.png", { type: "image/png" }),
    );
    await expect(args.onSelect).toHaveBeenCalledTimes(1);
  },
};
