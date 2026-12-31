import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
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

export const Quiet: Story = {
  args: { appearance: "quiet", label: "WS 2026/27", href: "#ws-2026" },
  play: async ({ canvas }) => {
    for (const link of canvas.getAllByRole("link", { name: "WS 2026/27" })) {
      await expect(link).toHaveAttribute("href", "#ws-2026");
    }
  },
};

export const Brand: Story = {
  args: {
    appearance: "brand",
    label: "Corps Borussia zu Musterstadt",
    href: "#start",
  },
  play: async ({ canvas }) => {
    for (const link of canvas.getAllByRole("link", {
      name: "Corps Borussia zu Musterstadt",
    })) {
      await expect(link).toHaveAttribute("href", "#start");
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

export const NavigationWithGlyph: Story = {
  args: {
    appearance: "navigation",
    label: "Übersicht",
    href: "#uebersicht",
    glyph: glyphs.home,
    isCurrent: true,
  },
  play: async ({ canvas }) => {
    // The glyph is decoration, so the name stays the label.
    for (const link of canvas.getAllByRole("link", { name: "Übersicht" })) {
      await expect(link).toHaveAttribute("aria-current", "page");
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

export const OpensInNewTab: Story = {
  args: { opensInNewTab: true },
  play: async ({ canvas }) => {
    for (const link of canvas.getAllByRole("link", { name: "Satzung" })) {
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
  },
};

export const Struck: Story = {
  args: { isStruck: true },
  play: async ({ canvas }) => {
    for (const link of canvas.getAllByRole("link", { name: "Satzung" })) {
      await expect(link).toHaveStyle({ textDecorationLine: "line-through" });
    }
  },
};

export const Button: Story = {
  args: {
    appearance: "button",
    label: "E-Mail schreiben",
    href: "mailto:max@example.org",
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("link", { name: "E-Mail schreiben" })[0],
    ).toHaveAttribute("href", "mailto:max@example.org");
  },
};

/** A link shown only as its glyph; its label names it. */
export const Glyph: Story = {
  args: {
    appearance: "glyph",
    label: "Herunterladen",
    href: "#download",
    glyph: glyphs.download,
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("link", { name: "Herunterladen" })[0],
    ).toBeVisible();
    await expect(canvas.queryAllByText("Herunterladen")).toEqual([]);
  },
};

/** The name of a card; the card around it opens the link. */
export const Card: Story = {
  args: { appearance: "card", label: "Anna Berg", href: "#anna" },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("link", { name: "Anna Berg" })[0],
    ).toHaveAttribute("href", "#anna");
  },
};

/** The name of a card that matters less than those around it. */
export const CardQuiet: Story = {
  args: {
    appearance: "card",
    label: "Anna Berg",
    href: "#anna",
    isQuiet: true,
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("link", { name: "Anna Berg" })[0],
    ).toBeVisible();
  },
};
