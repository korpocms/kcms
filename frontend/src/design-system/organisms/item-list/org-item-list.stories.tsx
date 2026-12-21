import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { OrgItemList } from "./org-item-list.tsx";

const meta = {
  title: "Organisms/ItemList",
  component: OrgItemList,
  args: {
    label: "Mitglieder",
    emptyText: "Noch keine Mitglieder.",
    items: [
      { id: "m-1", label: "Max Muster", detail: "Bursch" },
      { id: "m-2", label: "Erika Beispiel" },
    ],
  },
} satisfies Meta<typeof OrgItemList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Selectable: Story = {
  args: { selectedId: "m-1", onSelect: fn() },
  play: async ({ args, canvas }) => {
    const [current] = canvas.getAllByRole("button", { current: true });
    await expect(current).toHaveTextContent("Max Muster");
    const [other] = canvas.getAllByRole("button", { name: "Erika Beispiel" });
    await userEvent.click(other);
    await expect(args.onSelect).toHaveBeenCalledWith("m-2");
  },
};

export const Movable: Story = {
  args: { selectedId: "m-1", onSelect: fn(), onMove: fn() },
  play: async ({ args, canvas }) => {
    const [first] = canvas.getAllByRole("button", { name: /Max Muster/ });
    first.focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await expect(args.onMove).toHaveBeenCalledWith("m-1", 1);
  },
};

export const WithAction: Story = {
  args: { action: { label: "Entfernen", onPress: fn() } },
  play: async ({ args, canvas }) => {
    const [remove] = canvas.getAllByRole("button", { name: "Entfernen" });
    await userEvent.click(remove);
    await expect(args.action?.onPress).toHaveBeenCalledWith("m-1");
  },
};

export const Empty: Story = {
  args: { items: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Noch keine Mitglieder.")).toHaveLength(2);
  },
};

export const Loading: Story = {
  args: { loadingLabel: "Mitglieder werden geladen" },
  play: async ({ canvas }) => {
    for (const list of canvas.getAllByRole("list", { name: "Mitglieder" })) {
      await expect(list).toHaveAttribute("aria-busy", "true");
    }
    await expect(canvas.getAllByText("Mitglieder werden geladen")).toHaveLength(
      2,
    );
  },
};
