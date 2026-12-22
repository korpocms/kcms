import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { AtomListOption } from "./atom-list-option.tsx";

const meta = {
  title: "Atoms/ListOption",
  component: AtomListOption,
  args: {
    label: "Max Muster",
    detail: "Bursch",
    isSelected: false,
    onPress: fn(),
  },
} satisfies Meta<typeof AtomListOption>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Unselected: Story = {
  play: async ({ args, canvas }) => {
    const [option] = canvas.getAllByRole("button", { name: /Max Muster/ });
    await userEvent.click(option);
    await expect(args.onPress).toHaveBeenCalledTimes(1);
  },
};

export const Movable: Story = {
  args: { onMove: fn() },
  play: async ({ args, canvas }) => {
    const [option] = canvas.getAllByRole("button", { name: /Max Muster/ });
    option.focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    await expect(args.onMove).toHaveBeenCalledWith("down");
  },
};

export const Selected: Story = {
  args: { isSelected: true },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("button", { current: true })).toHaveLength(
      2,
    );
  },
};

export const Struck: Story = {
  args: { label: "Convent", detail: "So, 27.12.", isStruck: true },
  play: async ({ canvas }) => {
    for (const label of canvas.getAllByText("Convent")) {
      await expect(label).toHaveStyle({ textDecorationLine: "line-through" });
    }
  },
};
