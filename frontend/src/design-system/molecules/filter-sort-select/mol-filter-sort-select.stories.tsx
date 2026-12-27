import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { MolFilterSortSelect } from "./mol-filter-sort-select.tsx";

const meta = {
  title: "Molecules/FilterSortSelect",
  component: MolFilterSortSelect,
  args: {
    title: "Sortieren nach",
    options: [
      { id: "changed", label: "Zuletzt geändert" },
      { id: "created", label: "Erstellt" },
      { id: "name", label: "Name" },
    ],
    selectedId: "changed",
    onChange: fn(),
    direction: "desc",
    directions: { asc: "Aufsteigend", desc: "Absteigend" },
    directionTitle: "Richtung",
    onDirection: fn(),
  },
} satisfies Meta<typeof MolFilterSortSelect>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Descending: Story = {
  play: async ({ args, canvas }) => {
    const [changed] = canvas.getAllByRole("radio", {
      name: "Zuletzt geändert",
    });
    await expect(changed).toBeChecked();
    const [name] = canvas.getAllByRole("radio", { name: "Name" });
    await userEvent.click(name as HTMLElement);
    await expect(args.onChange).toHaveBeenCalledWith("name");
    const [ascending] = canvas.getAllByRole("radio", { name: "Aufsteigend" });
    await userEvent.click(ascending as HTMLElement);
    await expect(args.onDirection).toHaveBeenCalledWith("asc");
  },
};

export const Ascending: Story = {
  args: { selectedId: "name", direction: "asc" },
};
