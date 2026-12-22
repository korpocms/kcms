import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { AtomAvatar } from "./atom-avatar.tsx";

const meta = {
  title: "Atoms/Avatar",
  component: AtomAvatar,
  args: { name: "Heiner Niehaus" },
} satisfies Meta<typeof AtomAvatar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Initials: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent(/HN/);
  },
};

export const Picture: Story = {
  args: {
    pictureUrl:
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1'%3E%3Crect width='1' height='1' fill='%23888'/%3E%3C/svg%3E",
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("img")).toHaveAttribute("alt", "");
  },
};

export const Large: Story = {
  args: { size: "l" },
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent(/HN/);
  },
};

export const Medium: Story = {
  args: { size: "m" },
};

export const Small: Story = {
  args: { size: "s" },
};

/** Fills a square box, as at the edge of a card. */
export const Fill: Story = {
  args: { size: "fill" },
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent(/HN/);
  },
};
