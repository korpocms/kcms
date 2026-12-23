import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { AtomCodeChip } from "./atom-code-chip.tsx";

const meta = {
  title: "Atoms/CodeChip",
  component: AtomCodeChip,
  args: { label: "semester:", onPress: fn() },
} satisfies Meta<typeof AtomCodeChip>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Keyword: Story = {
  play: async ({ args, canvas }) => {
    const [chip] = canvas.getAllByRole("button", { name: "semester:" });
    await userEvent.click(chip);
    await expect(args.onPress).toHaveBeenCalledTimes(1);
    chip.blur();
  },
};

export const Query: Story = {
  args: { label: 'charge:Senior semester:"WS 2025/26"' },
};
