import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { OrgMonthGrid } from "./org-month-grid.tsx";

const meta = {
  title: "Organisms/MonthGrid",
  component: OrgMonthGrid,
  parameters: { screenshot: { widths: [390, 1280] } },
  args: {
    label: "Dezember 2026",
    year: 2026,
    month: 12,
    weekdayNames: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
    today: "2026-12-22",
    holidays: new Map([
      ["2026-12-25", "1. Weihnachtsfeiertag"],
      ["2026-12-26", "2. Weihnachtsfeiertag"],
    ]),
    days: [
      {
        date: "2026-12-08",
        chips: [
          {
            id: "a",
            label: "Stammtisch",
            meta: "20 s.t.",
            href: "#stammtisch",
            tone: "neutral",
            isMuted: true,
          },
        ],
      },
      {
        date: "2026-12-25",
        chips: [
          {
            id: "b",
            label: "Vortrag",
            meta: "19:30 · Bibliothek",
            href: "#vortrag",
            tone: "primary",
          },
        ],
      },
      {
        date: "2026-12-27",
        chips: [
          {
            id: "c",
            label: "Convent",
            meta: "20 s.t.",
            href: "#convent",
            tone: "danger",
            isStruck: true,
          },
          { id: "d", label: "Ausklang", meta: "22 c.t.", tone: "neutral" },
        ],
      },
    ],
  },
} satisfies Meta<typeof OrgMonthGrid>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Month: Story = {
  play: async ({ canvas }) => {
    const [days] = canvas.getAllByRole("list", { name: "Dezember 2026" });
    // December 2026 starts on a Tuesday: 30 November, 31 days, 1 to 3 January.
    await expect(days?.children).toHaveLength(35);
    const [today] = canvas.getAllByText("22");
    await expect(today?.closest("li")).toHaveAttribute("aria-current", "date");
    await expect(
      canvas.getAllByRole("link", { name: "Vortrag 19:30 · Bibliothek" })[0],
    ).toHaveAttribute("href", "#vortrag");
  },
};

/** The entry open in the record panel is filled. */
export const Selected: Story = {
  args: {
    days: meta.args.days.map((day) => ({
      ...day,
      chips: day.chips.map((chip) => ({
        ...chip,
        isSelected: chip.id === "b",
      })),
    })),
  },
};
