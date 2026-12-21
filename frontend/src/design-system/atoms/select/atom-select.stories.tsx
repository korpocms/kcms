import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { AtomSelect } from "./atom-select.tsx";

const meta = {
  title: "Atoms/Select",
  component: AtomSelect,
  args: {
    label: "Status",
    value: "fux",
    options: [
      { value: "fux", label: "Fux" },
      { value: "bursch", label: "Bursch" },
    ],
    onChange: fn(),
  },
} satisfies Meta<typeof AtomSelect>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithOptions: Story = {
  play: async ({ args, canvas }) => {
    const [select] = canvas.getAllByRole("combobox", { name: "Status" });
    await userEvent.selectOptions(select, "bursch");
    await expect(args.onChange).toHaveBeenCalledWith("bursch");
  },
};
