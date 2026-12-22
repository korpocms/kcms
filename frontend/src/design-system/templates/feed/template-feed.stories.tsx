import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { OrgDataSection } from "../../organisms/data-section/org-data-section.tsx";
import { OrgPageHeader } from "../../organisms/page-header/org-page-header.tsx";
import { OrgStickyAside } from "../../organisms/sticky-aside/org-sticky-aside.tsx";
import { TemplateFeed } from "./template-feed.tsx";

const meta = {
  title: "Templates/Feed",
  component: TemplateFeed,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    header: (
      <OrgPageHeader
        title="Willkommen, Bernd"
        description="Was in deiner Verbindung im Semester passiert."
      />
    ),
    content: (
      <OrgStickyAside
        content={
          <AtomText text="17. Dezember 2026 · Weihnachtskneipe" font="body" />
        }
        aside={
          <OrgDataSection
            title="WS 2026/27"
            rows={[{ label: "Senior", value: "Max Muster" }]}
          />
        }
      />
    ),
  },
} satisfies Meta<typeof TemplateFeed>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Timeline: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("17. Dezember 2026 · Weihnachtskneipe")[0],
    ).toBeVisible();
  },
};
