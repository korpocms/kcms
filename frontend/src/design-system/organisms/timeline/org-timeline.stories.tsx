import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { OrgTimeline } from "./org-timeline.tsx";

const meta = {
  title: "Organisms/Timeline",
  component: OrgTimeline,
  args: {
    label: "Termine",
    entries: [
      {
        id: "1",
        date: "17.12.2026",
        title: "Weihnachtsdinner",
        href: "#dinner",
        glyph: glyphs.calendar,
        tone: "primary",
        detail: { glyph: glyphs.minus, text: "nicht angemeldet" },
      },
      {
        id: "2",
        date: "05.12.2026",
        title: "60. Geburtstag von Heiner Niehaus",
        href: "#geburtstag",
        glyph: glyphs.cake,
        tone: "success",
      },
    ],
  },
} satisfies Meta<typeof OrgTimeline>;

export default meta;

type Story = StoryObj<typeof meta>;

export const PrimaryAndSuccess: Story = {
  play: async ({ canvas }) => {
    const [list] = canvas.getAllByRole("list", { name: "Termine" });
    await expect(list?.querySelectorAll("li")).toHaveLength(2);
    for (const link of canvas.getAllByRole("link", {
      name: "Weihnachtsdinner",
    })) {
      await expect(link).toHaveAttribute("href", "#dinner");
    }
  },
};
