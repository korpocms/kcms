import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { MolTitleMessage } from "../../molecules/title-message/mol-title-message.tsx";
import { OrgItemList } from "../../organisms/item-list/org-item-list.tsx";
import { TemplateMasterDetail } from "./template-master-detail.tsx";

const meta = {
  title: "Templates/MasterDetail",
  component: TemplateMasterDetail,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    navigation: (
      <MolTitleMessage
        title="Verwaltung"
        message="Mitglieder, Semester und Chargen."
        titleElement="h1"
      />
    ),
    master: (
      <OrgItemList
        label="Mitglieder"
        emptyText="Noch keine Mitglieder."
        items={[{ id: "m-1", label: "Max Muster" }]}
      />
    ),
    detail: (
      <MolTitleMessage title="Max Muster" message="Bursch seit 2021-06-20." />
    ),
  },
} satisfies Meta<typeof TemplateMasterDetail>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithContent: Story = {
  play: async ({ canvas }) => {
    for (const heading of canvas.getAllByRole("heading", {
      level: 1,
      name: "Verwaltung",
    })) {
      await expect(heading).toBeVisible();
    }
  },
};
