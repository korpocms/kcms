import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { AtomBadge } from "./atom-badge.tsx";

const meta = {
  title: "Atoms/Badge",
  component: AtomBadge,
  args: { count: 3 },
} satisfies Meta<typeof AtomBadge>;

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
