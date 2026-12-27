import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { OrgAgenda } from "./org-agenda.tsx";

const meta = {
  title: "Organisms/Agenda",
  component: OrgAgenda,
  args: {
    label: "Dezember 2026",
    emptyText: "Keine Veranstaltungen.",
    entries: [
      {
        id: "a",
        weekday: "Di",
        day: "08",
        title: "Stammtisch",
        href: "#stammtisch",
        lines: ["20 Uhr s.t. · Zum Löwen"],
        badges: [{ label: "io", tone: "neutral" }],
        isMuted: true,
      },
      {
        id: "b",
        weekday: "Fr",
        day: "25",
        title: "Vortrag: Geschichte der Verbindung",
        href: "#vortrag",
        lines: ["19:30 Uhr · Bibliothek", "Zivil"],
        badges: [{ label: "o", tone: "neutral" }],
      },
      {
        id: "c",
        weekday: "So",
        day: "27",
        title: "Convent",
        href: "#convent",
        lines: ["20 Uhr s.t. · Conventsraum"],
        badges: [
          { label: "abgesagt", tone: "danger" },
          { label: "ho", tone: "neutral" },
        ],
        isStruck: true,
      },
    ],
  },
} satisfies Meta<typeof OrgAgenda>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithMarker: Story = {
  args: { marker: { label: "Heute · Di, 22.12.", index: 1 } },
  play: async ({ canvas }) => {
    const [list] = canvas.getAllByRole("list", { name: "Dezember 2026" });
    await expect(list?.children[1]).toHaveTextContent("Heute · Di, 22.12.");
    for (const link of canvas.getAllByRole("link", { name: "Convent" })) {
      await expect(link).toHaveStyle({ textDecorationLine: "line-through" });
    }
  },
};

export const MarkerAtEnd: Story = {
  args: { marker: { label: "Heute · Do, 31.12.", index: 3 } },
};

export const Empty: Story = {
  args: { entries: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Keine Veranstaltungen.")).toHaveLength(2);
  },
};

export const Plain: Story = {
  args: { appearance: "plain" },
};

/** The entry open beside the agenda fills its date block. */
export const Selected: Story = {
  args: {
    entries: meta.args.entries.map((entry) => ({
      ...entry,
      isSelected: entry.id === "b",
    })),
  },
  play: async ({ canvasElement }) => {
    await expect(
      canvasElement.querySelectorAll('[aria-current="true"]'),
    ).toHaveLength(2);
  },
};
