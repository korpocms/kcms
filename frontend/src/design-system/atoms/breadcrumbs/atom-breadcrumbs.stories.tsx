import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent } from "storybook/test";
import { AtomBreadcrumbs } from "./atom-breadcrumbs.tsx";

const meta = {
  title: "Atoms/Breadcrumbs",
  component: AtomBreadcrumbs,
  args: {
    label: "Pfad",
    items: [
      { label: "Verwaltung", href: "#verwaltung" },
      { label: "Mitglieder", href: "#mitglieder" },
      { label: "Max Mustermann", href: "#max-mustermann" },
    ],
  },
} satisfies Meta<typeof AtomBreadcrumbs>;

export default meta;

type Story = StoryObj<typeof meta>;

export const LastIsCurrent: Story = {
  play: async ({ canvas }) => {
    for (const link of canvas.getAllByRole("link", { name: "Mitglieder" })) {
      await expect(link).toHaveAttribute("href", "#mitglieder");
      await expect(link).not.toHaveAttribute("aria-current");
    }
    for (const current of canvas.getAllByText("Max Mustermann")) {
      await expect(current).toHaveAttribute("aria-current", "page");
    }
  },
};

export const SingleItem: Story = {
  args: { items: [{ label: "Verwaltung", href: "#verwaltung" }] },
};

export const KeyboardFocus: Story = {
  play: async ({ canvas }) => {
    const [first] = canvas.getAllByRole("link", { name: "Verwaltung" });
    await userEvent.tab();
    await expect(first).toHaveFocus();
    await expect(first).toHaveAttribute("data-focus-visible", "true");
  },
};
