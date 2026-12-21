import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { OrgNameList } from "./org-name-list.tsx";

const meta = {
  title: "Organisms/NameList",
  component: OrgNameList,
  args: {
    title: "Gruppen",
    items: [{ name: "Bursch", detail: "Status" }, { name: "Senior" }],
    emptyText: "In keiner Gruppe.",
  },
} satisfies Meta<typeof OrgNameList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Names: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("listitem")).toHaveLength(2);
  },
};

export const Empty: Story = {
  args: { items: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("In keiner Gruppe.")).toBeVisible();
  },
};
