import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { MolSearchField } from "./mol-search-field.tsx";

const meta = {
  title: "Molecules/SearchField",
  component: MolSearchField,
  args: {
    label: "Suchen",
    value: "",
    onChange: fn(),
  },
} satisfies Meta<typeof MolSearchField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  play: async ({ args, canvas }) => {
    const [input] = canvas.getAllByRole("searchbox", { name: "Suchen" });
    await userEvent.type(input, "K");
    await expect(args.onChange).toHaveBeenCalledWith("K");
    input.blur();
  },
};

export const Filled: Story = {
  args: { value: "Kneipe" },
  play: async ({ args, canvas }) => {
    const [input] = canvas.getAllByRole("searchbox", { name: "Suchen" });
    await expect(input).toHaveValue("Kneipe");
    await userEvent.click(input);
    await userEvent.keyboard("{Escape}");
    await expect(args.onChange).toHaveBeenCalledWith("");
    input.blur();
  },
};
