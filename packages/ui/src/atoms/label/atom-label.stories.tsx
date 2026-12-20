import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { AtomLabel } from "./atom-label.tsx";

const meta = {
  title: "Atoms/Label",
  component: AtomLabel,
  args: {
    text: "E-Mail-Adresse",
  },
} satisfies Meta<typeof AtomLabel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    for (const label of canvas.getAllByText("E-Mail-Adresse")) {
      await expect(label.tagName).toBe("LABEL");
    }
  },
};
