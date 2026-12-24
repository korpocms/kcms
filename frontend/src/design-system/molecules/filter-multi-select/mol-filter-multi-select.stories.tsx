import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { MolFilterMultiSelect } from "./mol-filter-multi-select.tsx";

const meta = {
  title: "Molecules/FilterMultiSelect",
  component: MolFilterMultiSelect,
  args: {
    title: "Status",
    options: [
      { id: "bursch", label: "Bursch (8)" },
      { id: "fux", label: "Fux (8)" },
      { id: "ah", label: "Alter Herr (11)" },
    ],
    selectedIds: ["bursch", "fux", "ah"],
    onChange: fn(),
    selectAll: "Alle auswählen",
    only: "nur",
  },
} satisfies Meta<typeof MolFilterMultiSelect>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Every option checked: there is nothing to select, so the button rests. */
export const AllChecked: Story = {
  play: async ({ args, canvas }) => {
    const [selectAll] = canvas.getAllByRole("button", {
      name: "Alle auswählen",
    });
    await expect(selectAll).toBeDisabled();
    const [fux] = canvas.getAllByRole("checkbox", { name: "Fux (8)" });
    await userEvent.click(fux as HTMLElement);
    await expect(args.onChange).toHaveBeenLastCalledWith(["bursch", "ah"]);
    const [only] = canvas.getAllByRole("button", { name: "nur Fux (8)" });
    await userEvent.click(only as HTMLElement);
    await expect(args.onChange).toHaveBeenLastCalledWith(["fux"]);
  },
};

/** Some options checked: "Alle auswählen" checks every option. */
export const SomeChecked: Story = {
  args: { selectedIds: ["fux"] },
  play: async ({ args, canvas }) => {
    const [selectAll] = canvas.getAllByRole("button", {
      name: "Alle auswählen",
    });
    await userEvent.click(selectAll as HTMLElement);
    await expect(args.onChange).toHaveBeenLastCalledWith([
      "bursch",
      "fux",
      "ah",
    ]);
  },
};

/** The last checked option stays checked: an empty filter shows nothing. */
export const LastChecked: Story = {
  args: { selectedIds: ["fux"], onChange: fn() },
  play: async ({ args, canvas }) => {
    const [fux] = canvas.getAllByRole("checkbox", { name: "Fux (8)" });
    await userEvent.click(fux as HTMLElement);
    await expect(args.onChange).not.toHaveBeenCalled();
  },
};
