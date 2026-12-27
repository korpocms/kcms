import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { AtomBackButton } from "./atom-back-button.tsx";

const meta = {
  title: "Atoms/BackButton",
  component: AtomBackButton,
  args: { label: "Filter", onPress: fn() },
} satisfies Meta<typeof AtomBackButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    const [back] = canvas.getAllByRole("button", { name: "Filter" });
    await userEvent.click(back as HTMLElement);
    await expect(args.onPress).toHaveBeenCalledOnce();
  },
};
