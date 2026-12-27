import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { AtomCount } from "./atom-count.tsx";

const meta = {
  title: "Atoms/Count",
  component: AtomCount,
  args: { count: 3 },
} satisfies Meta<typeof AtomCount>;

export default meta;

type Story = StoryObj<typeof meta>;

export const SingleDigit: Story = {
  play: async ({ canvas }) => {
    for (const badge of canvas.getAllByText("3")) {
      await expect(badge).toHaveAttribute("aria-hidden", "true");
    }
  },
};

export const ManyDigits: Story = {
  args: { count: 128 },
};

export const Neutral: Story = {
  args: { tone: "neutral" },
};

export const Primary: Story = {
  args: { tone: "primary" },
};
