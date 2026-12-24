import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { AtomKeyHint } from "./atom-key-hint.tsx";

const meta = {
  title: "Atoms/KeyHint",
  component: AtomKeyHint,
  args: { keys: "Strg K" },
} satisfies Meta<typeof AtomKeyHint>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Combination: Story = {
  play: async ({ canvas }) => {
    for (const key of canvas.getAllByText("Strg K")) {
      await expect(key.tagName).toBe("KBD");
    }
  },
};

export const Arrows: Story = { args: { keys: "↑↓" } };

// Beside a control that names its shortcut itself.
export const Decorative: Story = {
  args: { keys: "⌘K", isDecorative: true },
  play: async ({ canvas }) => {
    for (const key of canvas.getAllByText("⌘K")) {
      await expect(key).toHaveAttribute("aria-hidden", "true");
    }
  },
};
