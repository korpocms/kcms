import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { AtomSkeleton } from "./atom-skeleton.tsx";

const meta = {
  title: "Atoms/Skeleton",
  component: AtomSkeleton,
} satisfies Meta<typeof AtomSkeleton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Line: Story = {
  args: { shape: "line" },
  play: async ({ canvasElement }) => {
    for (const placeholder of canvasElement.querySelectorAll("span")) {
      await expect(placeholder).toHaveAttribute("aria-hidden", "true");
    }
  },
};

export const Block: Story = {
  args: { shape: "block" },
};

export const Labelled: Story = {
  args: { shape: "line", label: "Wird geladen" },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Wird geladen")).toHaveLength(2);
  },
};
