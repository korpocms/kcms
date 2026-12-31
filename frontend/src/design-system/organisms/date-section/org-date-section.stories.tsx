import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { OrgDateSection } from "./org-date-section.tsx";

const meta = {
  title: "Organisms/DateSection",
  component: OrgDateSection,
  args: {
    title: "Unsere Besuche",
    emptyText: "Noch keine Besuche.",
    entries: [
      {
        id: "1",
        date: "15.05.2027",
        title: "125. Stiftungsfest",
        href: "#1",
        note: "2 Chargierte",
      },
      {
        id: "2",
        date: "17.01.2026",
        title: "Winterkneipe",
        href: "#2",
        note: "1 Chargierter",
        badges: [{ label: "abgesagt", tone: "neutral" }],
        isStruck: true,
        isMuted: true,
      },
      {
        id: "3",
        date: "17.05.2025",
        title: "Festkommers zum 123. Stiftungsfest mit Fahnenweihe",
        href: "#3",
        note: "4 Chargierte",
        isMuted: true,
      },
    ],
  },
} satisfies Meta<typeof OrgDateSection>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Entries: Story = {
  play: async ({ canvas }) => {
    const [list] = canvas.getAllByRole("list", { name: "Unsere Besuche" });
    await expect(list.children).toHaveLength(3);
    await expect(
      canvas.getAllByRole("link", { name: "Winterkneipe" })[0],
    ).toHaveAttribute("href", "#2");
  },
};

export const Empty: Story = {
  args: { entries: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Noch keine Besuche.")[0]).toBeVisible();
  },
};

export const Loading: Story = {
  args: { entries: [], loadingLabel: "Wird geladen …" },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("list", { name: "Unsere Besuche" })[0],
    ).toHaveAttribute("aria-busy", "true");
  },
};
