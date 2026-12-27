import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { AtomChip } from "./atom-chip.tsx";

const meta = {
  title: "Atoms/Chip",
  component: AtomChip,
  args: { label: "Weihnachtskneipe", meta: "20 c.t. · Kneipsaal" },
} satisfies Meta<typeof AtomChip>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  args: { tone: "primary", href: "#kneipe" },
  play: async ({ canvas }) => {
    for (const link of canvas.getAllByRole("link", {
      name: "Weihnachtskneipe 20 c.t. · Kneipsaal",
    })) {
      await expect(link).toHaveAttribute("href", "#kneipe");
    }
  },
};

export const Neutral: Story = {
  args: { tone: "neutral" },
};

export const Danger: Story = {
  args: { tone: "danger", isStruck: true },
  play: async ({ canvas }) => {
    for (const chip of canvas.getAllByText("Weihnachtskneipe")) {
      await expect(chip).toHaveStyle({ textDecorationLine: "line-through" });
    }
  },
};

export const Muted: Story = {
  args: { tone: "primary", isMuted: true },
};

/** The entry open in a panel is filled with the primary colour. */
export const Selected: Story = {
  args: { tone: "neutral", href: "#kneipe", isSelected: true },
};

/** An all-day entry: filled with its tone, with a calendar glyph. */
export const AllDay: Story = {
  args: { tone: "primary", isAllDay: true, label: "Stiftungsfest" },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Stiftungsfest")[0]).toBeVisible();
  },
};
