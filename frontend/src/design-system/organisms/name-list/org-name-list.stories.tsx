import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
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

export const WithAction: Story = {
  args: {
    title: "Zusätzliche Rechte",
    description:
      "Wer dieses Amt innehat, erhält diese Rechte zusätzlich zu seinen übrigen.",
    items: [{ name: "Mitglieder ansehen" }, { name: "Semester bearbeiten" }],
    emptyText: "Keine Rechte.",
    action: { label: "Bearbeiten", onPress: fn() },
  },
  play: async ({ args, canvas }) => {
    const lists = canvas.getAllByRole("list", { name: "Zusätzliche Rechte" });
    await expect(lists).toHaveLength(2);
    const [edit] = canvas.getAllByRole("button", { name: "Bearbeiten" });
    await userEvent.click(edit as HTMLElement);
    await expect(args.action?.onPress).toHaveBeenCalledTimes(1);
  },
};

export const Loading: Story = {
  args: { loadingLabel: "Lädt …" },
  play: async ({ canvas }) => {
    for (const list of canvas.getAllByRole("list", { name: "Gruppen" })) {
      await expect(list).toHaveAttribute("aria-busy", "true");
      await expect(list).toHaveTextContent("Lädt …");
    }
  },
};
