import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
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
    const lists = canvas.getAllByRole("list", { name: "Gruppen" });
    await expect(lists).toHaveLength(2);
    for (const list of lists) {
      await expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    }
  },
};

export const Empty: Story = {
  args: { items: [] },
  play: async ({ canvas }) => {
    const messages = canvas.getAllByText("In keiner Gruppe.");
    await expect(messages).toHaveLength(2);
    for (const message of messages) {
      await expect(message).toBeVisible();
    }
    await expect(canvas.queryByRole("list")).toBeNull();
  },
};
