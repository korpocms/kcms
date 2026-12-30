import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { AtomDisclosure } from "./atom-disclosure.tsx";

const meta = {
  title: "Atoms/Disclosure",
  component: AtomDisclosure,
  args: {
    label: "Verwaltung",
    children: "Mitglieder, Status, Semester",
  },
} satisfies Meta<typeof AtomDisclosure>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Collapsed: Story = {
  play: async ({ canvas }) => {
    const [trigger] = canvas.getAllByRole("button", { name: "Verwaltung" });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(trigger);
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
  },
};

export const Section: Story = {
  args: { appearance: "section", label: "Fux (6)", defaultExpanded: true },
  play: async ({ canvas }) => {
    const [trigger] = canvas.getAllByRole("button", { name: "Fux (6)" });
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(
      canvas.getAllByRole("heading", { level: 2, name: "Fux (6)" })[0],
    ).toBeVisible();
  },
};

/** A line of a card over a longer text, hidden at first. */
export const Detail: Story = {
  args: {
    appearance: "detail",
    label: "Bundeslied",
    children: "Wir halten fest und treu zusammen",
  },
  play: async ({ canvas }) => {
    const [trigger] = canvas.getAllByRole("button", { name: "Bundeslied" });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(canvas.queryAllByRole("heading")).toHaveLength(0);
    await userEvent.click(trigger);
    await expect(
      canvas.getAllByText("Wir halten fest und treu zusammen")[0],
    ).toBeVisible();
  },
};

export const Navigation: Story = {
  args: { appearance: "navigation" },
};

export const Expanded: Story = {
  args: { defaultExpanded: true },
  play: async ({ canvas }) => {
    const [trigger] = canvas.getAllByRole("button", { name: "Verwaltung" });
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
  },
};

export const WithGlyph: Story = {
  args: { glyph: glyphs.briefcase, defaultExpanded: true },
  play: async ({ canvas }) => {
    // The glyph is decoration, so the name stays the label.
    const [trigger] = canvas.getAllByRole("button", { name: "Verwaltung" });
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
  },
};
