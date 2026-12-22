import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { OrgDataSection } from "../data-section/org-data-section.tsx";
import { OrgStickyAside } from "./org-sticky-aside.tsx";

const meta = {
  title: "Organisms/StickyAside",
  component: OrgStickyAside,
  args: {
    content: (
      <AtomText
        text="Was im Semester passiert ist, Eintrag für Eintrag."
        font="body"
      />
    ),
    aside: (
      <OrgDataSection
        title="WS 2026/27"
        rows={[
          { label: "Senior", value: "Max Muster" },
          { label: "Consenior", value: "Paul Hartmann" },
        ]}
      />
    ),
  },
} satisfies Meta<typeof OrgStickyAside>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithCard: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Max Muster")[0]).toBeVisible();
  },
};
