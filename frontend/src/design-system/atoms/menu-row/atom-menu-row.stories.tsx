import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { AtomMenuRow } from "./atom-menu-row.tsx";

const meta = {
  title: "Atoms/MenuRow",
  component: AtomMenuRow,
  args: {
    name: "Semester",
    value: "Alle",
    isChanged: false,
    onPress: fn(),
  },
} satisfies Meta<typeof AtomMenuRow>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Unchanged: Story = {
  play: async ({ args, canvas }) => {
    const [row] = canvas.getAllByRole("button", { name: /Semester/u });
    await userEvent.click(row as HTMLElement);
    await expect(args.onPress).toHaveBeenCalledOnce();
  },
};

export const Changed: Story = {
  args: { value: "3 ausgewählt", isChanged: true },
  play: async ({ args, canvas }) => {
    const [row] = canvas.getAllByRole("button", { name: /Semester/u });
    row?.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(args.onPress).toHaveBeenCalledOnce();
  },
};

export const LongValue: Story = {
  args: {
    value: "WS 2025/26, SS 2025, WS 2024/25, SS 2024, WS 2023/24",
    isChanged: true,
  },
};

export const Action: Story = {
  args: { name: "Filter zurücksetzen", value: undefined, isChanged: undefined },
};

export const DisabledAction: Story = {
  args: {
    name: "Filter zurücksetzen",
    value: undefined,
    isChanged: undefined,
    isDisabled: true,
  },
};
