import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { OrgNavigationList } from "./org-navigation-list.tsx";

const meta = {
  title: "Organisms/NavigationList",
  component: OrgNavigationList,
  args: {
    label: "Bereiche",
    items: [
      { label: "Übersicht", href: "#uebersicht", isCurrent: true },
      { label: "Termine", href: "#termine", isCurrent: false },
      { label: "Mitglieder", href: "#mitglieder", isCurrent: false },
    ],
  },
} satisfies Meta<typeof OrgNavigationList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithCurrentEntry: Story = {
  play: async ({ canvas }) => {
    for (const list of canvas.getAllByRole("list", { name: "Bereiche" })) {
      await expect(list).toBeVisible();
    }
    for (const link of canvas.getAllByRole("link", { name: "Übersicht" })) {
      await expect(link).toHaveAttribute("aria-current", "page");
    }
    for (const link of canvas.getAllByRole("link", { name: "Termine" })) {
      await expect(link).not.toHaveAttribute("aria-current");
    }
  },
};

export const SingleEntry: Story = {
  args: {
    items: [{ label: "Übersicht", href: "#uebersicht", isCurrent: true }],
  },
};

export const WithBadge: Story = {
  args: {
    items: [
      { label: "Übersicht", href: "#uebersicht", isCurrent: false },
      {
        label: "Registrierungen",
        href: "#antraege",
        isCurrent: true,
        badge: 3,
        badgeLabel: "Registrierungen, 3 offen",
      },
      {
        label: "Termine",
        href: "#termine",
        isCurrent: false,
        badge: 0,
        badgeLabel: "Termine, 0 offen",
      },
    ],
  },
  play: async ({ canvas }) => {
    for (const link of canvas.getAllByRole("link", {
      name: "Registrierungen, 3 offen",
    })) {
      await expect(link).toHaveAttribute("aria-current", "page");
    }
    for (const link of canvas.getAllByRole("link", { name: "Termine" })) {
      await expect(link).not.toHaveAttribute("aria-label");
    }
  },
};

export const WithGroup: Story = {
  args: {
    items: [
      { label: "Übersicht", href: "#uebersicht", isCurrent: false },
      {
        label: "Verwaltung",
        badge: 3,
        badgeLabel: "Verwaltung, 3 offen",
        items: [
          { label: "Mitglieder", href: "#mitglieder", isCurrent: true },
          {
            label: "Registrierungen",
            href: "#registrierungen",
            isCurrent: false,
            badge: 3,
            badgeLabel: "Registrierungen, 3 offen",
          },
        ],
      },
    ],
  },
  play: async ({ canvas }) => {
    const [group] = canvas.getAllByRole("button", {
      name: "Verwaltung, 3 offen",
    });
    await expect(group).toHaveAttribute("aria-expanded", "true");
    const [members] = canvas.getAllByRole("link", { name: "Mitglieder" });
    await expect(members).toHaveAttribute("aria-current", "page");
    await userEvent.click(group);
    await expect(group).toHaveAttribute("aria-expanded", "false");
  },
};

export const WithGlyphs: Story = {
  args: {
    items: [
      {
        label: "Übersicht",
        href: "#uebersicht",
        glyph: glyphs.home,
        isCurrent: false,
      },
      {
        label: "Veranstaltungen",
        href: "#veranstaltungen",
        glyph: glyphs.calendar,
        isCurrent: false,
      },
      {
        label: "Verwaltung",
        glyph: glyphs.briefcase,
        items: [
          { label: "Mitglieder", href: "#mitglieder", isCurrent: true },
          { label: "Semester", href: "#semester", isCurrent: false },
        ],
      },
    ],
  },
  play: async ({ canvas }) => {
    const [group] = canvas.getAllByRole("button", { name: "Verwaltung" });
    await expect(group).toHaveAttribute("aria-expanded", "true");
    const [members] = canvas.getAllByRole("link", { name: "Mitglieder" });
    await expect(members).toHaveAttribute("aria-current", "page");
    for (const link of canvas.getAllByRole("link", { name: "Übersicht" })) {
      await expect(link).not.toHaveAttribute("aria-current");
    }
  },
};
