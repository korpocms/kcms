import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { OrgSectionGrid } from "./org-section-grid.tsx";

const meta = {
  title: "Organisms/SectionGrid",
  component: OrgSectionGrid,
  parameters: { layout: "padded", screenshot: { widths: [390, 1280] } },
  args: {
    cards: [
      {
        id: "a",
        title: "Nächste Termine",
        showAll: {
          label: "Alle anzeigen",
          accessibleLabel: "Alle anzeigen: Nächste Termine",
          href: "#termine",
        },
        content: (
          <>
            <AtomText text="Fr., 08.01. · Stammtisch" font="body" />
            <AtomText text="Sa., 16.01. · Kneipe" font="body" />
            <AtomText text="Fr., 22.01. · Vortrag" font="body" />
          </>
        ),
      },
      {
        id: "b",
        title: "Geburtstage",
        content: <AtomText text="Sa., 02.01. · Jonas Weber" font="body" />,
      },
      {
        id: "c",
        title: "Zu erledigen",
        content: <AtomText text="Registrierungen freigeben" font="body" />,
      },
    ],
  },
} satisfies Meta<typeof OrgSectionGrid>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Cards: Story = {
  play: async ({ canvas, canvasElement }) => {
    // Every story shows in the light and the dark theme.
    await expect(canvas.getAllByRole("heading")).toHaveLength(6);
    const [showAll] = canvas.getAllByRole("link", {
      name: "Alle anzeigen: Nächste Termine",
    });
    await expect(showAll).toHaveAttribute("href", "#termine");
    const [first, second, third] = [
      ...canvasElement.querySelectorAll("section"),
    ].map((section) => section.getBoundingClientRect());
    // Side by side, cards match in height; stacked, each keeps its own.
    if (first !== undefined && second !== undefined && third !== undefined) {
      if (first.top === second.top) {
        await expect(first.height).toBe(second.height);
      } else {
        await expect(first.height).toBeGreaterThan(third.height);
      }
    }
  },
};
