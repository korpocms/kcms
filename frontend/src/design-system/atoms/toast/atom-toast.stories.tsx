import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { AtomToast } from "./atom-toast.tsx";

const meta = {
  title: "Atoms/Toast",
  component: AtomToast,
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
} satisfies Meta<typeof AtomToast>;

export default meta;

type Story = StoryObj<typeof meta>;

export const None: Story = {
  args: { state: { status: "none" } },
  play: async ({ canvas }) => {
    for (const region of canvas.getAllByRole("status")) {
      await expect(region).toBeEmptyDOMElement();
    }
  },
};

export const Shown: Story = {
  args: {
    state: { status: "shown", key: "1", message: "Mitglied gespeichert." },
  },
  play: async ({ canvas }) => {
    for (const region of canvas.getAllByRole("status")) {
      await expect(region).toHaveTextContent("Mitglied gespeichert.");
    }
  },
};
