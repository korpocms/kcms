import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { MolFilterSingleSelect } from "./mol-filter-single-select.tsx";

const meta = {
  title: "Molecules/FilterSingleSelect",
  component: MolFilterSingleSelect,
  args: {
    title: "Sortieren",
    options: [
      { id: "lastName", label: "Nachname" },
      { id: "firstName", label: "Vorname" },
      { id: "joined", label: "Eintritt, früheste zuerst" },
    ],
    selectedId: "lastName",
    onChange: fn(),
  },
} satisfies Meta<typeof MolFilterSingleSelect>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    const [lastName] = canvas.getAllByRole("radio", { name: "Nachname" });
    await expect(lastName).toBeChecked();
    const [joined] = canvas.getAllByRole("radio", {
      name: "Eintritt, früheste zuerst",
    });
    await userEvent.click(joined as HTMLElement);
    await expect(args.onChange).toHaveBeenCalledWith("joined");
  },
};
