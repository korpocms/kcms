import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { OrgDataSection } from "../data-section/org-data-section.tsx";
import { OrgSectionGrid } from "./org-section-grid.tsx";

const meta = {
  title: "Organisms/SectionGrid",
  component: OrgSectionGrid,
  parameters: { layout: "padded", screenshot: { widths: [390, 1280] } },
  args: {
    sections: [
      {
        id: "a",
        content: (
          <OrgDataSection
            title="Nächste Termine"
            rows={[{ label: "Fr., 08.01.", value: "Stammtisch" }]}
          />
        ),
      },
      {
        id: "b",
        content: (
          <OrgDataSection
            title="Geburtstage"
            rows={[{ label: "Sa., 02.01.", value: "Jonas Weber wird 30" }]}
          />
        ),
      },
      {
        id: "c",
        content: (
          <OrgDataSection
            title="Zu erledigen"
            rows={[{ label: "Registrierungen", value: "2" }]}
          />
        ),
      },
    ],
  },
} satisfies Meta<typeof OrgSectionGrid>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Cards: Story = {
  play: async ({ canvas }) => {
    // Every story shows in the light and the dark theme.
    await expect(canvas.getAllByRole("heading")).toHaveLength(6);
  },
};
