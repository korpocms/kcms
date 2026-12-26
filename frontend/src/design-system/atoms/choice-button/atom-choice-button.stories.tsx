import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { AtomChoiceButton } from "./atom-choice-button.tsx";

const meta = {
  title: "Atoms/ChoiceButton",
  component: AtomChoiceButton,
  args: { label: "Fux", onPress: fn() },
} satisfies Meta<typeof AtomChoiceButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: "Fux" });
    await userEvent.click(button as HTMLElement);
    await expect(args.onPress).toHaveBeenCalledTimes(1);
  },
};
