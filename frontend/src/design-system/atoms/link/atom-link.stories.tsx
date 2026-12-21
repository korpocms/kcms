import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent } from "storybook/test";
import { AtomLink } from "./atom-link.tsx";

const meta = {
  title: "Atoms/Link",
  component: AtomLink,
  args: {
    label: "Satzung",
    href: "#satzung",
  },
} satisfies Meta<typeof AtomLink>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Inline: Story = {
  args: { appearance: "inline" },
  play: async ({ canvas }) => {
    for (const link of canvas.getAllByRole("link", { name: "Satzung" })) {
      await expect(link).toHaveAttribute("href", "#satzung");
    }
  },
};

export const Navigation: Story = {
  args: { appearance: "navigation", label: "Übersicht", href: "#uebersicht" },
  play: async ({ canvas }) => {
    for (const link of canvas.getAllByRole("link", { name: "Übersicht" })) {
      await expect(link).not.toHaveAttribute("aria-current");
    }
  },
};

export const NavigationCurrent: Story = {
  args: {
    appearance: "navigation",
    label: "Übersicht",
    href: "#uebersicht",
    isCurrent: true,
  },
  play: async ({ canvas }) => {
    for (const link of canvas.getAllByRole("link", { name: "Übersicht" })) {
      await expect(link).toHaveAttribute("aria-current", "page");
    }
  },
};

export const KeyboardFocus: Story = {
  args: { appearance: "navigation", label: "Übersicht", href: "#uebersicht" },
  play: async ({ canvas }) => {
    const [link] = canvas.getAllByRole("link", { name: "Übersicht" });
    await userEvent.tab();
    await expect(link).toHaveFocus();
    // The focus stays on the link, so the screenshot shows the ring.
    await expect(link).toHaveAttribute("data-focus-visible", "true");
  },
};
