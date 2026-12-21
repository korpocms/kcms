import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { AtomBadge } from "./atom-badge.tsx";

const meta = {
  title: "Atoms/Badge",
  component: AtomBadge,
  args: { label: "Aktiv" },
} satisfies Meta<typeof AtomBadge>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Neutral: Story = {
  args: { tone: "neutral", label: "Entwurf" },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Entwurf")).toHaveLength(2);
  },
};

export const Primary: Story = {
  args: { tone: "primary", label: "Neu" },
};

export const Success: Story = {
  args: { tone: "success", label: "Aktiv" },
};

export const Warning: Story = {
  args: { tone: "warning", label: "Ausstehend" },
};

export const Danger: Story = {
  args: { tone: "danger", label: "Gesperrt" },
};
