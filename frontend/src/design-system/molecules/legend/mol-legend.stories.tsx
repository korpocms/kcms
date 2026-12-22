import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { MolLegend } from "./mol-legend.tsx";

const meta = {
  title: "Molecules/Legend",
  component: MolLegend,
  args: {
    label: "Legende",
    entries: [
      { label: "Öffentlich", tone: "primary" },
      { label: "Intern", tone: "neutral" },
      { label: "Abgesagt", tone: "danger", isStruck: true },
      { label: "Vorbei", tone: "neutral", isMuted: true },
    ],
  },
} satisfies Meta<typeof MolLegend>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Chips: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("list", { name: "Legende" })).toHaveLength(
      2,
    );
  },
};

export const WithBadges: Story = {
  args: { badges: ["io", "o", "ho"] },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("ho")).toHaveLength(2);
  },
};
