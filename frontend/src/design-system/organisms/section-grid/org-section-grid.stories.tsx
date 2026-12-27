import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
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
        showAll: { label: "Alle anzeigen", onPress: fn() },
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
  play: async ({ args, canvas, canvasElement }) => {
    // Every story shows in the light and the dark theme.
    await expect(canvas.getAllByRole("heading")).toHaveLength(6);
    const [showAll] = canvas.getAllByRole("button", { name: "Alle anzeigen" });
    if (showAll !== undefined) {
      await userEvent.click(showAll);
    }
    await expect(args.cards[0]?.showAll?.onPress).toHaveBeenCalled();
    const [first, second] = canvasElement.querySelectorAll("section");
    await expect(first?.getBoundingClientRect().height).toBe(
      second?.getBoundingClientRect().height,
    );
  },
};
